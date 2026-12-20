"""WebSocket fan-out of telemetry to connected dashboard clients.

Protocol (all messages are JSON text frames)::

    server -> client
      {"type": "hello",     "version": "<app version>", "status": {...}}
      {"type": "telemetry", "seq": 123, "data": {...decoded packet...}}
      {"type": "status",    "status": {...}}           # listener state changed
      {"type": "radio",     "status": "playing", "url": "https://..."}  # host radio player state
      {"type": "pong"}

    client -> server
      {"type": "ping"}
      {"type": "keyPress", "key": "e"}                 # relayed as a simulated key press
      {"type": "radio", "url": "https://..." | null, "volume": 0.7, "muted": false}  # play on the host

Every client message is logged at INFO (one escaped, length-capped line; see ``describe_client_message``).
Key presses are relayed as-is (the web app's auto gearbox decides when to shift); only
the keys in ``keyboard.ALLOWED_KEYS`` are accepted, and a key already held is not re-pressed.
Radio commands go to the host radio player (see ``host_radio.py``); its state is sent to every client on
change and to each new client right after ``hello``. Clients disconnecting never stop the radio.

Telemetry is rate limited to ``max_rate_hz``; only the newest packet is sent
so slow clients never build up a backlog.
"""

from __future__ import annotations

import asyncio
import json
import logging
from typing import Any, Callable
from urllib.parse import urlsplit

from aiohttp import WSMsgType, hdrs, web

from forza_infotainment import __version__
from forza_infotainment.host_radio import NullRadioPlayer, RadioPlayer, RadioState, parse_radio_command
from forza_infotainment.keyboard import KeyPresser, NullKeyboard, normalize_key

log = logging.getLogger(__name__)

SEND_TIMEOUT_S = 2.0


def _dumps(obj: Any) -> str:
    return json.dumps(obj, separators=(",", ":"), allow_nan=False)


LOGGED_MESSAGE_MAX_CHARS = 200


def describe_client_message(msg: dict[str, Any]) -> str:
    """A client message as one log-safe line: compact JSON, ASCII-escaped (no raw newlines), length-capped.

    Messages come from any LAN client, so they are never logged verbatim.
    """
    text = json.dumps(msg, separators=(",", ":"), ensure_ascii=True, default=str)
    if len(text) > LOGGED_MESSAGE_MAX_CHARS:
        text = text[: LOGGED_MESSAGE_MAX_CHARS - 3] + "..."
    return text


_DEFAULT_PORTS = {"http": 80, "https": 443}


def _authority(scheme: str, host: str, port: int | None) -> str:
    host = host.lower()
    if ":" in host:  # IPv6 literal
        host = f"[{host}]"
    return host if port is None or port == _DEFAULT_PORTS.get(scheme) else f"{host}:{port}"


def origin_matches_host(origin: str, host: str) -> bool:
    """True if a browser ``Origin`` header names the same host:port as the ``Host`` header.

    The dashboard is always served from this server, so its page origin equals the
    host it connects to. Non-browser clients send no ``Origin`` and are not checked here.
    """
    try:
        o = urlsplit(origin)
        h = urlsplit(f"{o.scheme}://{host}")
        if o.scheme not in _DEFAULT_PORTS or not o.hostname or not h.hostname:
            return False
        return _authority(o.scheme, o.hostname, o.port) == _authority(o.scheme, h.hostname, h.port)
    except ValueError:
        return False


class TelemetryHub:
    def __init__(
        self,
        status_provider: Callable[[], dict[str, Any]],
        max_rate_hz: float = 60.0,
        keyboard: KeyPresser | None = None,
        radio: RadioPlayer | None = None,
    ) -> None:
        self._status_provider = status_provider
        self._keyboard: KeyPresser = keyboard or NullKeyboard()
        self._radio: RadioPlayer = radio or NullRadioPlayer()
        self._radio_state = RadioState()
        self._keys_down: dict[str, asyncio.Task[None]] = {}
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
            loop = asyncio.get_running_loop()

            def on_radio_state(state: RadioState) -> None:  # any thread (the Qt player calls it on the UI thread)
                try:
                    loop.call_soon_threadsafe(self._on_radio_state, state)
                except RuntimeError:
                    pass  # loop closed during shutdown

            self._radio.set_state_listener(on_radio_state)

    async def stop(self) -> None:
        if self._task is not None:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None
        self._radio.set_state_listener(None)
        for task in list(self._keys_down.values()):
            task.cancel()  # the presser releases the key on cancellation
        await asyncio.gather(*self._keys_down.values(), return_exceptions=True)
        self._keys_down.clear()
        for ws in list(self._clients):
            await ws.close(code=1001, message=b"Server shutting down")
        self._clients.clear()

    # ------------------------------------------------------------ publishing
    def publish(self, packet: dict[str, Any]) -> None:
        """Called from the loop thread for every decoded packet."""
        self._latest = packet
        self._seq += 1
        self._new_data.set()

    def _on_radio_state(self, state: RadioState) -> None:
        self._radio_state = state
        asyncio.create_task(self._broadcast(_dumps(state.to_message())))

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
        origin = request.headers.get(hdrs.ORIGIN)
        if origin is not None and not origin_matches_host(origin, request.host):
            # Browsers don't apply CORS to WebSockets, so without this any web page the
            # user opens could read the telemetry stream (cross-site WebSocket hijacking).
            log.warning("Rejected WebSocket from %s: cross-origin %r", request.remote or "?", origin)
            raise web.HTTPForbidden(text="Cross-origin WebSocket connections are not allowed")
        ws = web.WebSocketResponse(heartbeat=20.0, max_msg_size=64 * 1024)
        await ws.prepare(request)
        peer = request.remote or "?"
        self._clients.add(ws)
        log.info("WebSocket client connected from %s (%d total)", peer, len(self._clients))
        try:
            await ws.send_str(_dumps({"type": "hello", "version": __version__, "status": self._status_provider()}))
            await ws.send_str(_dumps(self._radio_state.to_message()))
            if self._latest is not None:
                await ws.send_str(_dumps({"type": "telemetry", "seq": self._seq, "data": self._latest}))
            async for msg in ws:
                if msg.type == WSMsgType.TEXT:
                    await self._on_client_message(ws, msg.data, peer)
                elif msg.type == WSMsgType.ERROR:
                    log.debug("WebSocket error from %s: %s", peer, ws.exception())
        except (ConnectionResetError, asyncio.CancelledError):
            pass
        finally:
            self._clients.discard(ws)
            log.info("WebSocket client %s disconnected (%d total)", peer, len(self._clients))
        return ws

    async def _on_client_message(self, ws: web.WebSocketResponse, raw: str, peer: str = "?") -> None:
        try:
            msg = json.loads(raw)
        except ValueError:
            msg = None
        if not isinstance(msg, dict):
            log.info("WebSocket message from %s ignored (not a JSON object): %.80r", peer, raw)
            return
        log.info("WebSocket message from %s: %s", peer, describe_client_message(msg))
        if msg.get("type") == "ping":
            await ws.send_str(_dumps({"type": "pong"}))
        elif msg.get("type") == "keyPress":
            self._press_key(msg.get("key"))
        elif msg.get("type") == "radio":
            command = parse_radio_command(msg)
            if command is None:
                log.warning("Ignored radio request from %s (invalid url, volume or muted)", peer)
            else:
                self._radio.apply(command)

    def _press_key(self, raw_key: object) -> None:
        key = normalize_key(raw_key)
        if key is None:
            log.warning("Ignored key press request for %.20r (not an allowed key)", raw_key)
            return
        if key in self._keys_down:
            return  # still held from the previous request
        task = asyncio.create_task(self._run_press(key), name=f"key-press-{key}")
        self._keys_down[key] = task

    async def _run_press(self, key: str) -> None:
        try:
            await self._keyboard.press(key)
        except Exception:
            log.exception("Key press %r failed", key)
        finally:
            self._keys_down.pop(key, None)
