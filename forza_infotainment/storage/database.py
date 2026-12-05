"""SQLite storage for the car list and per-car player stats.

Everything here is synchronous and must run on ONE thread (see ``CarService``, which
owns a single-worker executor for it). The database is a file in the user data
directory; no server process is involved.

Every write is logged at INFO with a "DB write:" prefix, so it shows in the desktop app's
Logs page and in ``app.log``.

Tables:
  ``cars``       reference list: ordinal -> name (from the bundled or downloaded car list)
  ``car_stats``  player records per ordinal and rating (PI), written only by the web app
                 through the API (see ``stats.py``). No foreign key to ``cars``: records are
                 kept for ordinals the list does not know yet.
  ``car_features`` what the "Toggle Convertible" key does per car: ``convertible`` (roof),
                 ``track`` (track mode) or ``drift`` (drift mode). A copy of the bundled
                 ``fh6_car_features.json``, replaced whenever that file changes; cars not listed have
                 none. Types are validated by ``car_features.py``, the table's only writer.
  ``meta``       key/value bookkeeping (list hashes, last update check)
"""

from __future__ import annotations

import logging
import sqlite3
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

from forza_infotainment.storage.car_features import FEATURE_TYPES
from forza_infotainment.storage.car_list import split_year
from forza_infotainment.storage.stats import CLASS_PI_RANGES, SORT_COLUMNS, STAT_COLUMNS, StatsQuery, format_stat

log = logging.getLogger(__name__)

SCHEMA_VERSION = 4
_LOG_VALUE_MAX = 80

_MIGRATIONS: dict[int, str] = {
    1: """
        CREATE TABLE meta (
            key   TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );
        CREATE TABLE cars (
            ordinal    INTEGER PRIMARY KEY,
            name       TEXT NOT NULL,
            year       INTEGER,
            source     TEXT NOT NULL,              -- 'bundled' | 'remote'
            delisted   INTEGER NOT NULL DEFAULT 0, -- 1 = missing from the latest downloaded list
            updated_at TEXT NOT NULL
        );
        -- Record columns must match STAT_FIELDS in stats.py (same names, same order).
        -- NULL = not recorded yet. Times in seconds, speeds in m/s.
        CREATE TABLE car_stats (
            ordinal                INTEGER NOT NULL,
            rating                 INTEGER NOT NULL,  -- performance index (PI) the records were set at
            top_speed_mps          REAL,
            zero_sixty_time        REAL,              -- 0-60 mph
            zero_hundred_time      REAL,              -- 0-100 mph
            quarter_mile_time      REAL,
            quarter_mile_speed_mps REAL,              -- speed at the end of the quarter mile
            created_at             TEXT NOT NULL,
            updated_at             TEXT NOT NULL,
            PRIMARY KEY (ordinal, rating)
        );
    """,
    # The Car stats table filters by rating (class) across every car; the primary key starts with the ordinal.
    2: """
        CREATE INDEX car_stats_rating ON car_stats (rating);
    """,
    3: """
        CREATE TABLE car_features (
            ordinal INTEGER PRIMARY KEY,
            type    TEXT NOT NULL CHECK (type IN ('convertible', 'track'))
        );
    """,
    # Drops the type constraint (v3 allowed only 'convertible' and 'track'): car_features.py validates the types,
    # so new ones (such as 'drift') need no schema change. The rows are kept.
    4: """
        CREATE TABLE car_features_v4 (
            ordinal INTEGER PRIMARY KEY,
            type    TEXT NOT NULL
        );
        INSERT INTO car_features_v4 (ordinal, type) SELECT ordinal, type FROM car_features;
        DROP TABLE car_features;
        ALTER TABLE car_features_v4 RENAME TO car_features;
    """,
}


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


@dataclass(frozen=True)
class ImportResult:
    added: int
    renamed: int
    delisted: int
    total: int


@dataclass(frozen=True)
class StatRow:
    ordinal: int
    rating: int
    values: dict[str, float | None]  # column -> value, every column in STAT_COLUMNS
    created_at: str
    updated_at: str

    @classmethod
    def from_row(cls, row: tuple) -> "StatRow":
        ordinal, rating, *values, created_at, updated_at = row
        return cls(ordinal, rating, dict(zip(STAT_COLUMNS, values)), created_at, updated_at)


_STAT_SELECT = f"SELECT ordinal, rating, {', '.join(STAT_COLUMNS)}, created_at, updated_at FROM car_stats"
_STAT_JOIN_SELECT = (
    f"SELECT s.ordinal, s.rating, {', '.join(f's.{c}' for c in STAT_COLUMNS)}, s.created_at, s.updated_at, c.name"
    " FROM car_stats s LEFT JOIN cars c ON c.ordinal = s.ordinal"
)


@dataclass(frozen=True)
class StatsPage:
    rows: list[tuple[StatRow, str | None]]  # (row, car name or None when the list doesn't know the ordinal)
    total: int  # rows matching the filters, on every page
    page: int  # the page returned (clamped to the last page)


class Database:
    def __init__(self, path: Path) -> None:
        self.path = path
        self._conn: sqlite3.Connection | None = None

    # -------------------------------------------------------------- lifecycle
    def open(self) -> None:
        """Open (creating if needed) and migrate the database.

        A file that is not a database (corrupted, or something else under that name) is
        moved aside and replaced, so the app keeps working. A locked or unreadable file
        raises ``sqlite3.OperationalError`` and is left alone.
        """
        self.path.parent.mkdir(parents=True, exist_ok=True)
        try:
            self._connect()
        except sqlite3.OperationalError:
            raise
        except sqlite3.DatabaseError as exc:
            self.close()
            aside = self.path.with_name(f"{self.path.name}.corrupt-{int(time.time())}")
            log.error("Database is unreadable (%s); moving it aside as %s", exc, aside.name)
            self.path.replace(aside)
            self._connect()

    def _connect(self) -> None:
        conn = sqlite3.connect(self.path, timeout=5.0, check_same_thread=False)
        self._conn = conn
        conn.execute("PRAGMA foreign_keys = ON")
        self._migrate()

    def close(self) -> None:
        if self._conn is not None:
            self._conn.close()
            self._conn = None

    @property
    def conn(self) -> sqlite3.Connection:
        if self._conn is None:
            raise RuntimeError("Database is not open")
        return self._conn

    def _migrate(self) -> None:
        version = self.conn.execute("PRAGMA user_version").fetchone()[0]
        if version > SCHEMA_VERSION:
            # Written by a newer app version: leave it untouched rather than guess.
            raise sqlite3.OperationalError(f"database schema v{version} is newer than this app (v{SCHEMA_VERSION})")
        for target in range(version + 1, SCHEMA_VERSION + 1):
            try:
                # One transaction per step (user_version is part of it), so a failed step leaves no half schema.
                self.conn.executescript(f"BEGIN; {_MIGRATIONS[target]} PRAGMA user_version = {target}; COMMIT;")
            except sqlite3.Error:
                self.conn.rollback()
                raise
            log.info("DB write: migrated schema to v%s", target)

    # ------------------------------------------------------------------- meta
    def get_meta(self, key: str) -> str | None:
        row = self.conn.execute("SELECT value FROM meta WHERE key = ?", (key,)).fetchone()
        return row[0] if row else None

    def set_meta(self, key: str, value: str) -> None:
        with self.conn:
            self.conn.execute(
                "INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                (key, value),
            )
        shown = value if len(value) <= _LOG_VALUE_MAX else value[: _LOG_VALUE_MAX - 3] + "..."
        log.info("DB write: meta %s = %s", key, shown)

    # ------------------------------------------------------------------- cars
    def import_cars(self, cars: dict[int, str], source: str) -> ImportResult:
        """Upsert a car list. Never deletes: stats and older entries are always kept.

        ``bundled`` adds new ordinals and updates names that came from an older bundled
        list, but never overwrites a name from a download (which is newer or equal).
        ``remote`` updates everything and flags ordinals that are no longer listed.
        """
        if source not in ("bundled", "remote"):
            raise ValueError(f"unknown car list source {source!r}")
        now = utc_now()
        existing = {
            ordinal: (name, row_source)
            for ordinal, name, row_source in self.conn.execute("SELECT ordinal, name, source FROM cars")
        }
        added = renamed = delisted = 0
        with self.conn:
            for ordinal, name in cars.items():
                current = existing.get(ordinal)
                if current is None:
                    added += 1
                elif current[0] == name or (source == "bundled" and current[1] == "remote"):
                    if source == "remote":
                        self.conn.execute(
                            "UPDATE cars SET source = 'remote', delisted = 0 WHERE ordinal = ?", (ordinal,)
                        )
                    continue
                else:
                    renamed += 1
                self.conn.execute(
                    """INSERT INTO cars (ordinal, name, year, source, delisted, updated_at) VALUES (?, ?, ?, ?, 0, ?)
                       ON CONFLICT(ordinal) DO UPDATE SET name = excluded.name, year = excluded.year,
                           source = excluded.source, delisted = 0, updated_at = excluded.updated_at""",
                    (ordinal, name, split_year(name), source, now),
                )
            if source == "remote":
                gone = [o for o in existing if o not in cars]
                for ordinal in gone:
                    self.conn.execute("UPDATE cars SET delisted = 1 WHERE ordinal = ?", (ordinal,))
                delisted = len(gone)
        total = self.conn.execute("SELECT COUNT(*) FROM cars").fetchone()[0]
        log.info(
            "DB write: cars <- %s list of %s: %s added, %s renamed, %s delisted, %s total",
            source,
            len(cars),
            added,
            renamed,
            delisted,
            total,
        )
        return ImportResult(added=added, renamed=renamed, delisted=delisted, total=total)

    def car_names(self) -> dict[int, str]:
        return dict(self.conn.execute("SELECT ordinal, name FROM cars"))

    def list_cars(self) -> list[tuple[int, str, int | None]]:
        return list(self.conn.execute("SELECT ordinal, name, year FROM cars ORDER BY name COLLATE NOCASE"))

    def get_car(self, ordinal: int) -> tuple[str, int | None] | None:
        row = self.conn.execute("SELECT name, year FROM cars WHERE ordinal = ?", (ordinal,)).fetchone()
        return (row[0], row[1]) if row else None

    # ----------------------------------------------------------- car features
    def replace_car_features(self, features: dict[int, str]) -> None:
        """Make ``car_features`` exactly ``{ordinal: type}`` (the bundled file is its only source)."""
        before = dict(self.conn.execute("SELECT ordinal, type FROM car_features"))
        with self.conn:
            self.conn.execute("DELETE FROM car_features")
            self.conn.executemany("INSERT INTO car_features (ordinal, type) VALUES (?, ?)", features.items())
        added = sum(1 for o in features if o not in before)
        changed = sum(1 for o, t in features.items() if o in before and before[o] != t)
        removed = sum(1 for o in before if o not in features)
        counts = ", ".join(f"{list(features.values()).count(kind)} {kind}" for kind in FEATURE_TYPES)
        log.info(
            "DB write: car_features <- bundled list of %s (%s): %s added, %s changed, %s removed",
            len(features),
            counts,
            added,
            changed,
            removed,
        )

    def car_feature(self, ordinal: int) -> str | None:
        row = self.conn.execute("SELECT type FROM car_features WHERE ordinal = ?", (ordinal,)).fetchone()
        return row[0] if row else None

    # ------------------------------------------------------------------ stats
    def save_stats(self, ordinal: int, rating: int, values: dict[str, float | None]) -> StatRow:
        """Store records for one car at one rating exactly as given (``{column: value}``, validated by ``stats.py``).

        The web app owns the record logic, so a worse value replaces a better one too, and
        ``None`` clears a record. Columns not given keep their stored value (NULL for a new row).
        """
        if not values or not set(values) <= set(STAT_COLUMNS):
            raise ValueError(f"unknown stat columns: {sorted(set(values) - set(STAT_COLUMNS))}")
        previous = self.get_stats(ordinal, rating)
        name = self.conn.execute("SELECT name FROM cars WHERE ordinal = ?", (ordinal,)).fetchone()
        now = utc_now()
        columns = [c for c in STAT_COLUMNS if c in values]
        # Column names come from the STAT_FIELDS allowlist, never from the request.
        with self.conn:
            self.conn.execute(
                f"""INSERT INTO car_stats (ordinal, rating, {", ".join(columns)}, created_at, updated_at)
                    VALUES (?, ?, {", ".join("?" * len(columns))}, ?, ?)
                    ON CONFLICT(ordinal, rating) DO UPDATE SET
                        {", ".join(f"{c} = excluded.{c}" for c in columns)}, updated_at = excluded.updated_at""",
                (ordinal, rating, *(values[c] for c in columns), now, now),
            )
        label = (f'#{ordinal} "{name[0]}"' if name else f"#{ordinal}") + f" PI {rating}"
        changes = ", ".join(
            _describe(c, values[c], previous.values[c] if previous else None) for c in columns
        )
        log.info("DB write: stats %s from web app: %s%s", label, changes, "" if previous else " (first record)")
        row = self.get_stats(ordinal, rating)
        assert row is not None
        return row

    def get_stats(self, ordinal: int, rating: int) -> StatRow | None:
        row = self.conn.execute(f"{_STAT_SELECT} WHERE ordinal = ? AND rating = ?", (ordinal, rating)).fetchone()
        return StatRow.from_row(row) if row else None

    def car_stats(self, ordinal: int) -> list[StatRow]:
        """Every rating's records for one car, lowest rating first."""
        rows = self.conn.execute(f"{_STAT_SELECT} WHERE ordinal = ? ORDER BY rating", (ordinal,))
        return [StatRow.from_row(row) for row in rows]

    def list_stats(self) -> list[StatRow]:
        rows = self.conn.execute(f"{_STAT_SELECT} ORDER BY updated_at DESC, ordinal, rating")
        return [StatRow.from_row(row) for row in rows]

    def query_stats(self, query: StatsQuery) -> StatsPage:
        """One page of records (every car and rating), filtered and sorted in SQL.

        Empty values sort last in both directions; ties fall back to the car name, then the highest rating. A page
        past the end returns the last page.
        """
        where: list[str] = []
        args: list[object] = []
        if query.classes:
            where.append("(" + " OR ".join("s.rating BETWEEN ? AND ?" for _ in query.classes) + ")")
            for cls in query.classes:
                args.extend(CLASS_PI_RANGES[cls])
        if query.ordinal is not None:
            where.append("s.ordinal = ?")
            args.append(query.ordinal)
        where_sql = f" WHERE {' AND '.join(where)}" if where else ""

        total = self.conn.execute(
            f"SELECT COUNT(*) FROM car_stats s LEFT JOIN cars c ON c.ordinal = s.ordinal{where_sql}", args
        ).fetchone()[0]
        last_page = max(1, -(-total // query.page_size))
        page = min(query.page, last_page)

        # The sort expression comes from the SORT_COLUMNS allowlist, never from the request.
        expr = SORT_COLUMNS[query.sort]
        direction = "DESC" if query.descending else "ASC"
        order = f"({expr}) IS NULL, {expr} {direction}, c.name IS NULL, c.name COLLATE NOCASE, s.rating DESC, s.ordinal"
        rows = self.conn.execute(
            f"{_STAT_JOIN_SELECT}{where_sql} ORDER BY {order} LIMIT ? OFFSET ?",
            (*args, query.page_size, (page - 1) * query.page_size),
        )
        return StatsPage(
            rows=[(StatRow.from_row(row[:-1]), row[-1]) for row in rows],
            total=total,
            page=page,
        )

    def stats_cars(self) -> list[tuple[int, str | None, int]]:
        """Every car with saved records: (ordinal, name or None, number of ratings), by name, unknown cars last."""
        return list(
            self.conn.execute(
                """SELECT s.ordinal, c.name, COUNT(*) FROM car_stats s LEFT JOIN cars c ON c.ordinal = s.ordinal
                   GROUP BY s.ordinal ORDER BY c.name IS NULL, c.name COLLATE NOCASE, s.ordinal"""
            )
        )


def _describe(column: str, value: float | None, previous: float | None) -> str:
    label = column.removesuffix("_mps").replace("_", " ")
    was = "" if previous is None else f" (was {format_stat(column, previous)})"
    return f"{label} {format_stat(column, value)}{was}"
