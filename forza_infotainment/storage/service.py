"""Car database service: runs on the backend's asyncio loop.

* Opens ``data.db`` in the user data directory and imports the car list bundled with
  the app whenever that file changes (so app updates bring their new cars along).
* Imports the bundled car feature list (convertible roof / track mode / drift mode per car) the same way,
  replacing the table whenever that file changes.
* Stores the per-car, per-rating records the web app sends (it decides what a record is and shows
  it, so the screen and the database never disagree; the host does not record anything
  from telemetry itself).
* Optionally downloads the newest car list from the community gist once a week.
* Answers the ``/api/cars`` and ``/api/stats`` requests (including the Car stats screen's paged table).

SQLite calls are blocking, so they all run on one dedicated worker thread (never on
the loop thread, and never on two threads at once). The status attributes below are
plain values that the Qt thread may read through ``Backend.snapshot()``.
"""

from __future__ import annotations

import asyncio
import hashlib
import logging
import sqlite3
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any, Awaitable, Callable, TypeVar

import aiohttp

from forza_infotainment import APP_NAME, __version__
from forza_infotainment.storage.car_features import CarFeaturesError, parse_car_features
from forza_infotainment.storage.car_list import MAX_BYTES, MIN_REMOTE_ENTRIES, CarListError, parse_car_list
from forza_infotainment.storage.database import Database, ImportResult, StatRow, utc_now
from forza_infotainment.storage.stats import STAT_FIELDS, StatsQuery

log = logging.getLogger(__name__)
T = TypeVar("T")

BUNDLED_CAR_LIST = Path(__file__).resolve().parent.parent / "data" / "fh6_car_ordinals.json"
BUNDLED_CAR_FEATURES = Path(__file__).resolve().parent.parent / "data" / "fh6_car_features.json"

UPDATE_INTERVAL_S = 7 * 24 * 3600.0  # once a week
UPDATE_RETRY_S = 3600.0
UPDATE_POLL_S = 15 * 60.0
UPDATE_STARTUP_DELAY_S = 30.0
DOWNLOAD_TIMEOUT_S = 20.0

# (status, body, etag). Status 304 means "not modified" (body is empty).
Fetcher = Callable[[str, "str | None"], Awaitable[tuple[int, bytes, "str | None"]]]


@dataclass(frozen=True)
class RefreshResult:
    status: str  # "updated" | "unchanged" | "failed"
    message: str
    added: int = 0
    renamed: int = 0


async def http_fetch(url: str, etag: str | None) -> tuple[int, bytes, str | None]:
    """GET ``url`` with a size cap. Sends no user data, only a generic User-Agent."""
    headers = {"User-Agent": f"{APP_NAME.replace(' ', '')}/{__version__}", "Accept": "application/json, text/plain"}
    if etag:
        headers["If-None-Match"] = etag
    timeout = aiohttp.ClientTimeout(total=DOWNLOAD_TIMEOUT_S)
    async with aiohttp.ClientSession(timeout=timeout) as session:
        async with session.get(url, headers=headers) as resp:
            if resp.status == 304:
                return 304, b"", etag
            if resp.status != 200:
                return resp.status, b"", None
            body = bytearray()
            async for chunk in resp.content.iter_chunked(64 * 1024):
                body += chunk
                if len(body) > MAX_BYTES:
                    raise CarListError("downloaded car list is too large")
            return 200, bytes(body), resp.headers.get("ETag")


class CarService:
    def __init__(
        self,
        db_path: Path,
        list_url: str,
        auto_update: Callable[[], bool],
        bundled_list: Path = BUNDLED_CAR_LIST,
        bundled_features: Path = BUNDLED_CAR_FEATURES,
        fetch: Fetcher = http_fetch,
        startup_delay: float = UPDATE_STARTUP_DELAY_S,
    ) -> None:
        self.db_path = db_path
        self.list_url = list_url
        self._auto_update = auto_update
        self._bundled_list = bundled_list
        self._bundled_features = bundled_features
        self._fetch = fetch
        self._startup_delay = startup_delay

        self._db = Database(db_path)
        self._executor: ThreadPoolExecutor | None = None
        self._tasks: list[asyncio.Task[None]] = []
        self._refresh_lock = asyncio.Lock()
        self._retry_at = 0.0

        # Status, safe to read from other threads (each attribute is replaced, never mutated).
        self.available = False
        self.error = ""
        self.updating = False
        self.names: dict[int, str] = {}
        self.list_source = ""
        self.list_updated_at = ""
        self.checked_at = ""

    # -------------------------------------------------------------- lifecycle
    async def start(self) -> None:
        self._executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="car-db")
        try:
            await self._run(self._open_sync)
        except (OSError, sqlite3.Error) as exc:
            self.error = f"Car database unavailable: {exc}"
            log.error(self.error)
            return
        self.available = True
        await self._load_status()
        loop = asyncio.get_running_loop()
        self._tasks = [loop.create_task(self._update_loop())]
        log.info("Car database ready: %s cars (%s list)", len(self.names), self.list_source or "no")

    async def stop(self) -> None:
        for task in self._tasks:
            task.cancel()
        await asyncio.gather(*self._tasks, return_exceptions=True)
        self._tasks = []
        if self.available:
            await self._run(self._db.close)
        self.available = False
        if self._executor is not None:
            self._executor.shutdown(wait=True)
            self._executor = None

    async def _run(self, fn: Callable[..., T], *args: Any) -> T:
        assert self._executor is not None
        return await asyncio.get_running_loop().run_in_executor(self._executor, fn, *args)

    def _open_sync(self) -> None:
        self._db.open()
        self._import_bundled_sync()
        self._import_features_sync()

    def _import_bundled_sync(self) -> None:
        try:
            raw = self._bundled_list.read_bytes()
        except OSError as exc:
            log.warning("Bundled car list not found (%s); using the cars already in the database", exc)
            return
        digest = hashlib.sha256(raw).hexdigest()
        if self._db.get_meta("bundled_sha256") == digest:
            return
        try:
            parsed = parse_car_list(raw)
        except CarListError as exc:
            log.error("Bundled car list is invalid: %s", exc)
            return
        result = self._db.import_cars(parsed.cars, "bundled")
        self._db.set_meta("bundled_sha256", digest)
        if self._db.get_meta("list_source") != "remote":
            self._db.set_meta("list_source", "bundled")
        if result.added or result.renamed:
            self._db.set_meta("list_updated_at", utc_now())
        log.info("Imported bundled car list: %s new, %s renamed, %s total", result.added, result.renamed, result.total)

    def _import_features_sync(self) -> None:
        """Copy the bundled car feature list into ``car_features`` when the file changed since the last import."""
        try:
            raw = self._bundled_features.read_bytes()
        except OSError as exc:
            log.warning("Bundled car feature list not found (%s); keeping the features already in the database", exc)
            return
        digest = hashlib.sha256(raw).hexdigest()
        if self._db.get_meta("features_sha256") == digest:
            return
        try:
            features = parse_car_features(raw)
        except CarFeaturesError as exc:
            log.error("Bundled car feature list is invalid: %s", exc)
            return
        self._db.replace_car_features(features)
        self._db.set_meta("features_sha256", digest)
        log.info("Imported bundled car feature list: %s cars", len(features))

    async def _load_status(self) -> None:
        def read() -> tuple[dict[int, str], str, str, str]:
            return (
                self._db.car_names(),
                self._db.get_meta("list_source") or "",
                self._db.get_meta("list_updated_at") or "",
                self._db.get_meta("remote_checked_at") or "",
            )

        self.names, self.list_source, self.list_updated_at, self.checked_at = await self._run(read)

    # ------------------------------------------------------------------ stats
    async def save_stats(self, ordinal: int, rating: int, values: dict[str, float | None]) -> dict[str, Any]:
        """Store records from the web app for one car at one rating (``{column: value}``, see ``stats.py``)."""
        row = await self._run(self._db.save_stats, ordinal, rating, values)
        return _stats_json(row)

    # -------------------------------------------------------------- API reads
    async def list_cars(self) -> list[dict[str, Any]]:
        rows = await self._run(self._db.list_cars)
        return [{"ordinal": o, "name": n, "year": y} for o, n, y in rows]

    async def car_info(self, ordinal: int) -> dict[str, Any]:
        car = await self._run(self._db.get_car, ordinal)
        rows = await self._run(self._db.car_stats, ordinal)
        toggle = await self._run(self._db.car_feature, ordinal)
        return {
            "ordinal": ordinal,
            "name": car[0] if car else None,
            "year": car[1] if car else None,
            "known": car is not None,
            "toggle": toggle,  # what the Toggle Convertible key does: "convertible" | "track" | "drift" | None
            "stats": [_stats_json(row) for row in rows],  # one entry per rating, lowest first
        }

    async def list_stats(self) -> list[dict[str, Any]]:
        rows = await self._run(self._db.list_stats)
        return [{"ordinal": row.ordinal, "name": self.names.get(row.ordinal), **_stats_json(row)} for row in rows]

    async def query_stats(self, query: StatsQuery) -> dict[str, Any]:
        """One page of the records table (``GET /api/stats/query``), filtered, sorted and paged in SQL."""
        result = await self._run(self._db.query_stats, query)
        return {
            "rows": [{"ordinal": row.ordinal, "name": name, **_stats_json(row)} for row, name in result.rows],
            "total": result.total,
            "page": result.page,
            "pageSize": query.page_size,
        }

    async def stats_cars(self) -> list[dict[str, Any]]:
        """Cars that have saved records (``GET /api/stats/cars``), by name."""
        rows = await self._run(self._db.stats_cars)
        return [{"ordinal": o, "name": n, "ratings": count} for o, n, count in rows]

    def list_status(self) -> dict[str, Any]:
        return {
            "available": self.available,
            "count": len(self.names),
            "source": self.list_source,
            "updatedAt": self.list_updated_at or None,
            "checkedAt": self.checked_at or None,
        }

    # ---------------------------------------------------------- remote update
    async def refresh(self) -> RefreshResult:
        """Download the car list now. Never raises: failures are returned and logged."""
        if not self.available:
            return RefreshResult("failed", self.error or "Car database unavailable")
        async with self._refresh_lock:
            self.updating = True
            try:
                result = await self._refresh()
            except (aiohttp.ClientError, asyncio.TimeoutError, OSError, CarListError, sqlite3.Error) as exc:
                message = str(exc) or type(exc).__name__
                log.warning("Car list update failed: %s", message)
                self.error = f"Car list update failed: {message}"
                return RefreshResult("failed", message)
            finally:
                self.updating = False
            self.error = ""
            log.info("Car list update: %s", result.message)
            return result

    async def _refresh(self) -> RefreshResult:
        etag, known_digest = await self._run(
            lambda: (self._db.get_meta("remote_etag"), self._db.get_meta("remote_sha256"))
        )
        status, body, new_etag = await self._fetch(self.list_url, etag)
        if status == 304:
            await self._mark_checked()
            return RefreshResult("unchanged", "Car list is up to date")
        if status != 200:
            raise CarListError(f"server answered HTTP {status}")
        digest = hashlib.sha256(body).hexdigest()
        if digest == known_digest:
            await self._mark_checked(new_etag)
            return RefreshResult("unchanged", "Car list is up to date")
        parsed = parse_car_list(body, MIN_REMOTE_ENTRIES)

        def apply() -> ImportResult:
            result = self._db.import_cars(parsed.cars, "remote")
            self._db.set_meta("remote_sha256", digest)
            self._db.set_meta("list_source", "remote")
            if result.added or result.renamed:
                self._db.set_meta("list_updated_at", utc_now())
            return result

        result = await self._run(apply)
        await self._mark_checked(new_etag)
        await self._load_status()
        if result.added or result.renamed:
            message = f"{result.added} new, {result.renamed} renamed ({result.total} cars)"
            return RefreshResult("updated", message, added=result.added, renamed=result.renamed)
        return RefreshResult("unchanged", f"No new cars ({result.total} cars)")

    async def _mark_checked(self, etag: str | None = None) -> None:
        now = utc_now()

        def write() -> None:
            self._db.set_meta("remote_checked_at", now)
            if etag:
                self._db.set_meta("remote_etag", etag)

        await self._run(write)
        self.checked_at = now

    def _update_due(self) -> bool:
        if time.time() < self._retry_at:
            return False
        if not self.checked_at:
            return True
        try:
            last = datetime.fromisoformat(self.checked_at).timestamp()
        except ValueError:
            return True
        return time.time() - last >= UPDATE_INTERVAL_S or last > time.time() + 60  # clock moved back

    async def _update_loop(self) -> None:
        await asyncio.sleep(self._startup_delay)
        while True:
            if self._auto_update() and self._update_due():
                result = await self.refresh()
                self._retry_at = time.time() + UPDATE_RETRY_S if result.status == "failed" else 0.0
            await asyncio.sleep(UPDATE_POLL_S)


def _stats_json(row: StatRow) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for field in STAT_FIELDS:
        value = row.values[field.column]
        out[field.key] = None if value is None else round(value, 3)
    return {"rating": row.rating, **out, "createdAt": row.created_at, "updatedAt": row.updated_at}


def iso_to_local(value: str) -> str:
    """'2026-12-03T10:00:00+00:00' -> '2026-12-03 11:00' in local time, for the desktop UI."""
    try:
        return datetime.fromisoformat(value).astimezone().strftime("%Y-%m-%d %H:%M")
    except ValueError:
        return value
