"""WebSocket fan-out of telemetry to connected dashboard clients.

Protocol (all messages are JSON text frames)::

    server -> client
      {"type": "hello",     "version": "1.0.0", "status": {...}}
      {"type": "telemetry", "seq": 123, "data": {...decoded packet...}}
      {"type": "status",    "status": {...}}           # listener state changed
      {"type": "pong"}

    client -> server
      {"type": "ping"}

Telemetry is rate limited to ``max_rate_hz``; only the newest packet is sent
so slow clients never build up a backlog.
"""

from __future__ import annotations

import asyncio
import json
import logging
from typing import Any, Callable

from aiohttp import WSMsgType, web

from forza_infotainment import __version__

log = logging.getLogger(__name__)

SEND_TIMEOUT_S = 2.0


def _dumps(obj: Any) -> str:
    return json.dumps(obj, separators=(",", ":"), allow_nan=False)


class TelemetryHub:
    def __init__(self, status_provider: Callable[[], dict[str, Any]], max_rate_hz: float = 60.0) -> None:
        self._status_provider = status_provider
        self._clients: set[web.WebSocketResponse] = set()
        self._interval = 1.0 / max_rate_hz
        self._latest: dict[str, Any] | None = None
        self._seq = 0
        self._sent_seq = 0
        self._new_data = asyncio.Event()
        self._task: asyncio.Task[None] | None = None

    @property
    def client_count(self) -> int:
        return len(self._clients)

    def set_max_rate(self, hz: float) -> None:
        self._interval = 1.0 / hz

    # ------------------------------------------------------------- lifecycle
    def start(self) -> None:
        if self._task is None:
            self._task = asyncio.create_task(self._pump(), name="ws-telemetry-pump")

    async def stop(self) -> None:
        if self._task is not None:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None
        for ws in list(self._clients):
            await ws.close(code=1001, message=b"Server shutting down")
        self._clients.clear()

    # ------------------------------------------------------------ publishing
    def publish(self, packet: dict[str, Any]) -> None:
        """Called from the loop thread for every decoded packet."""
        self._latest = packet
        self._seq += 1
        self._new_data.set()

    async def broadcast_status(self) -> None:
        await self._broadcast(_dumps({"type": "status", "status": self._status_provider()}))

    async def _pump(self) -> None:
        loop = asyncio.get_running_loop()
        while True:
            await self._new_data.wait()
            self._new_data.clear()
            started = loop.time()
            if self._clients and self._latest is not None and self._seq != self._sent_seq:
                self._sent_seq = self._seq
                await self._broadcast(_dumps({"type": "telemetry", "seq": self._seq, "data": self._latest}))
            await asyncio.sleep(max(0.0, self._interval - (loop.time() - started)))

    async def _broadcast(self, text: str) -> None:
        if not self._clients:
            return
        clients = list(self._clients)
        results = await asyncio.gather(
            *(asyncio.wait_for(ws.send_str(text), SEND_TIMEOUT_S) for ws in clients),
            return_exceptions=True,
        )
        for ws, result in zip(clients, results):
            if isinstance(result, BaseException):
                log.info("Dropping WebSocket client (%s)", type(result).__name__)
                self._clients.discard(ws)
                asyncio.create_task(ws.close())

    # --------------------------------------------------------------- handler
    async def handle(self, request: web.Request) -> web.WebSocketResponse:
        ws = web.WebSocketResponse(heartbeat=20.0, max_msg_size=64 * 1024)
        await ws.prepare(request)
        peer = request.remote or "?"
        self._clients.add(ws)
        log.info("WebSocket client connected from %s (%d total)", peer, len(self._clients))
        try:
            await ws.send_str(_dumps({"type": "hello", "version": __version__, "status": self._status_provider()}))
            if self._latest is not None:
                await ws.send_str(_dumps({"type": "telemetry", "seq": self._seq, "data": self._latest}))
            async for msg in ws:
                if msg.type == WSMsgType.TEXT:
                    await self._on_client_message(ws, msg.data)
                elif msg.type == WSMsgType.ERROR:
                    log.debug("WebSocket error from %s: %s", peer, ws.exception())
        except (ConnectionResetError, asyncio.CancelledError):
            pass
        finally:
            self._clients.discard(ws)
            log.info("WebSocket client %s disconnected (%d total)", peer, len(self._clients))
        return ws

    async def _on_client_message(self, ws: web.WebSocketResponse, raw: str) -> None:
        try:
            msg = json.loads(raw)
        except ValueError:
            return
        if isinstance(msg, dict) and msg.get("type") == "ping":
            await ws.send_str(_dumps({"type": "pong"}))
