"""Backend service: owns the asyncio loop (UDP listener + web/WebSocket server).

The loop runs on a dedicated background thread so any front end (Qt GUI or the
headless CLI) can drive it through the thread-safe methods below. Each control
method returns a :class:`concurrent.futures.Future`.
"""

from __future__ import annotations

import asyncio
import logging
import threading
import time
from concurrent.futures import Future
from dataclasses import dataclass, field
from typing import Any, Coroutine, TypeVar

from forza_infotainment import __version__
from forza_infotainment.config import AppConfig
from forza_infotainment.host_radio import NullRadioPlayer, RadioPlayer
from forza_infotainment.keyboard import KeyPresser, default_keyboard
from forza_infotainment.netinfo import display_host, lan_ips
from forza_infotainment.server import TelemetryHub, WebServer
from forza_infotainment.storage import CarService, RefreshResult
from forza_infotainment.telemetry import TelemetryListener

log = logging.getLogger(__name__)
T = TypeVar("T")


@dataclass(frozen=True)
class Snapshot:
    """Point-in-time view of the backend, safe to hand to the UI thread."""

    udp_running: bool
    udp_host: str
    udp_port: int
    udp_receiving: bool
    udp_packets: int
    udp_invalid: int
    udp_pps: float
    udp_last_sender: str
    udp_last_format: str
    udp_last_size: int
    udp_error: str
    http_running: bool
    http_host: str
    http_port: int
    http_error: str
    ws_path: str
    ws_clients: int
    web_root: str
    web_build_found: bool
    latest: dict[str, Any] | None = field(default=None)
    # Car database
    cars_available: bool = False
    car_count: int = 0
    car_list_source: str = ""  # "bundled" | "remote" | ""
    car_list_updated_at: str = ""  # ISO 8601 UTC, when the list last gained or renamed cars
    car_list_checked_at: str = ""  # ISO 8601 UTC, last successful download check
    car_list_updating: bool = False
    car_db_error: str = ""


class Backend:
    def __init__(
        self, config: AppConfig, keyboard: KeyPresser | None = None, radio: RadioPlayer | None = None
    ) -> None:
        self.config = config
        self.keyboard = keyboard if keyboard is not None else default_keyboard()
        # The Qt front end passes its player; headless runs can't play audio.
        self.radio = radio if radio is not None else NullRadioPlayer()
        self._loop: asyncio.AbstractEventLoop | None = None
        self._thread: threading.Thread | None = None
        self._ready = threading.Event()
        self._latest: dict[str, Any] | None = None
        self._last_receiving = False

        self.hub: TelemetryHub | None = None
        self.web: WebServer | None = None
        self.listener: TelemetryListener | None = None
        self.cars: CarService | None = None

    # ------------------------------------------------------------- lifecycle
    def start(self, timeout: float = 10.0) -> None:
        """Start the loop thread, the web server and (optionally) the UDP listener.

        Bind failures are logged and reflected in :meth:`snapshot` rather than raised,
        so the UI can show them and let the user pick another port.
        """
        if self._thread is not None:
            return
        self._thread = threading.Thread(target=self._run_loop, name="backend-loop", daemon=True)
        self._thread.start()
        if not self._ready.wait(timeout):
            raise RuntimeError("Backend event loop failed to start")
        # Never raises: a missing or locked database only disables the car features.
        self._submit(self._start_cars()).result(timeout)
        try:
            self.start_web().result(timeout)
        except OSError:
            pass
        if self.config.udp_autostart:
            try:
                self.start_udp().result(timeout)
            except OSError:
                pass

    def shutdown(self, timeout: float = 5.0) -> None:
        if self._loop is None or self._thread is None:
            return
        try:
            self._submit(self._shutdown()).result(timeout)
        except Exception:
            log.exception("Error during backend shutdown")
        self._loop.call_soon_threadsafe(self._loop.stop)
        self._thread.join(timeout)
        self._thread = None
        self._loop = None
        log.info("Backend stopped")

    def _run_loop(self) -> None:
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        self._loop = loop
        self.hub = TelemetryHub(self._status_dict, self.config.ws_max_rate_hz, self.keyboard, self.radio)
        self.listener = TelemetryListener(self._on_packet, self.config.packet_format)
        self.cars = CarService(
            self.config.resolved_database_path(),
            self.config.car_list_url,
            auto_update=lambda: self.config.car_list_auto_update,
        )
        self.web = WebServer(
            self.hub, self.config.resolved_web_root(), self._status_dict, self.config.ws_path, cars=self.cars
        )
        loop.call_soon(self._ready.set)
        loop.create_task(self._watch_stream())
        try:
            loop.run_forever()
        finally:
            pending = asyncio.all_tasks(loop)
            for task in pending:
                task.cancel()
            loop.run_until_complete(asyncio.gather(*pending, return_exceptions=True))
            loop.close()

    async def _shutdown(self) -> None:
        assert self.listener and self.web and self.cars
        await self.listener.stop()
        await self.web.stop()
        await self.cars.stop()

    def _submit(self, coro: Coroutine[Any, Any, T]) -> Future[T]:
        if self._loop is None:
            coro.close()
            raise RuntimeError("Backend is not running")
        return asyncio.run_coroutine_threadsafe(coro, self._loop)

    # ------------------------------------------------------------- controls
    def start_udp(self, port: int | None = None) -> Future[None]:
        if port is not None:
            self.config.udp_port = port
        return self._submit(self._start_udp())

    def stop_udp(self) -> Future[None]:
        return self._submit(self._stop_udp())

    def refresh_car_list(self) -> Future[RefreshResult]:
        """Download the newest car list now (ignores the weekly schedule). Never fails the future."""
        assert self.cars
        return self._submit(self.cars.refresh())

    def start_web(self, port: int | None = None) -> Future[None]:
        """(Re)start the HTTP/WebSocket server, optionally on a new port."""
        if port is not None:
            self.config.http_port = port
        return self._submit(self._start_web())

    async def _start_udp(self) -> None:
        assert self.listener and self.hub
        self.listener.packet_format = self.config.packet_format
        await self.listener.start(self.config.udp_host, self.config.udp_port)
        await self.hub.broadcast_status()

    async def _stop_udp(self) -> None:
        assert self.listener and self.hub
        await self.listener.stop()
        self._latest = None
        await self.hub.broadcast_status()

    async def _start_cars(self) -> None:
        assert self.cars
        try:
            await self.cars.start()
        except Exception:  # pragma: no cover - start() already handles expected errors
            log.exception("Car database failed to start")

    async def _start_web(self) -> None:
        assert self.web
        await self.web.start(self.config.http_host, self.config.http_port)

    # ------------------------------------------------------------- data flow
    def _on_packet(self, packet: dict[str, Any]) -> None:
        self._latest = packet
        assert self.hub
        self.hub.publish(packet)

    async def _watch_stream(self) -> None:
        """Notify clients when the telemetry stream starts or stops flowing."""
        while True:
            await asyncio.sleep(0.5)
            if self.listener is None or self.hub is None:
                continue
            receiving = self.listener.stats.receiving()
            if receiving != self._last_receiving:
                self._last_receiving = receiving
                log.info("Telemetry stream %s", "receiving" if receiving else "idle")
                await self.hub.broadcast_status()

    # ------------------------------------------------------------- read-only
    def _status_dict(self) -> dict[str, Any]:
        """Status exposed to web clients (/api/status and WebSocket)."""
        st = self.listener.stats if self.listener else None
        web = self.web
        port = web.port if web and web.running else self.config.http_port
        return {
            "version": __version__,
            "time": time.time(),
            "udp": {
                "running": bool(st and st.running),
                "port": st.port if st and st.running else self.config.udp_port,
                "receiving": bool(st and st.receiving()),
                "packetsPerSecond": st.packets_per_second() if st else 0.0,
                "format": st.last_format if st else "",
            },
            "server": {
                "port": port,
                "wsPath": self.config.ws_path,
                "clients": self.hub.client_count if self.hub else 0,
                "lanUrls": [f"http://{ip}:{port}" for ip in lan_ips()],
            },
            "input": {"keyRelay": self.keyboard.available},
            "audio": {"hostRadio": self.radio.available},
        }

    def snapshot(self) -> Snapshot:
        st = self.listener.stats if self.listener else None
        web = self.web
        return Snapshot(
            udp_running=bool(st and st.running),
            udp_host=self.config.udp_host,
            udp_port=st.port if st and st.running else self.config.udp_port,
            udp_receiving=bool(st and st.receiving()),
            udp_packets=st.packets if st else 0,
            udp_invalid=st.invalid_packets if st else 0,
            udp_pps=st.packets_per_second() if st else 0.0,
            udp_last_sender=st.last_sender if st else "",
            udp_last_format=st.last_format if st else "",
            udp_last_size=st.last_size if st else 0,
            udp_error=st.last_error if st else "",
            http_running=bool(web and web.running),
            http_host=display_host(self.config.http_host),
            http_port=web.port if web and web.running else self.config.http_port,
            http_error=web.last_error if web else "",
            ws_path=self.config.ws_path,
            ws_clients=self.hub.client_count if self.hub else 0,
            web_root=str(web.web_root) if web else "",
            web_build_found=bool(web and web.has_build()),
            latest=self._latest,
            **self._car_snapshot(),
        )

    def _car_snapshot(self) -> dict[str, Any]:
        cars = self.cars
        if cars is None:
            return {}
        return {
            "cars_available": cars.available,
            "car_count": len(cars.names),
            "car_list_source": cars.list_source,
            "car_list_updated_at": cars.list_updated_at,
            "car_list_checked_at": cars.checked_at,
            "car_list_updating": cars.updating,
            "car_db_error": cars.error,
        }
