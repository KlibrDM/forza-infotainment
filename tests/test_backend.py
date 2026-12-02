"""End-to-end: UDP packet in -> WebSocket JSON out, plus static file serving."""

import asyncio
import json
import logging
import socket
import sys
import time
from pathlib import Path

import aiohttp
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

from forza_infotainment.backend import Backend  # noqa: E402
from forza_infotainment.config import AppConfig  # noqa: E402
from forza_infotainment.keyboard import normalize_key  # noqa: E402
from forza_infotainment.server.hub import describe_client_message  # noqa: E402
from simulate_forza import build_packet  # noqa: E402


def free_port(kind: int) -> int:
    with socket.socket(socket.AF_INET, kind) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@pytest.fixture
def web_root(tmp_path: Path) -> Path:
    (tmp_path / "assets").mkdir()
    (tmp_path / "index.html").write_text("<!doctype html><title>dash</title>", encoding="utf-8")
    (tmp_path / "assets" / "app.js").write_text("console.log(1)", encoding="utf-8")
    (tmp_path / "maps").mkdir()
    (tmp_path / "maps" / "map.webp").write_bytes(b"RIFF" + bytes(4) + b"WEBP")
    return tmp_path


class FakeKeyboard:
    """Records presses instead of sending them, so tests never type into the desktop."""

    available = True

    def __init__(self) -> None:
        self.pressed: list[str] = []

    async def press(self, key: str) -> None:
        self.pressed.append(key)
        await asyncio.sleep(0.05)


@pytest.fixture
def backend(web_root: Path):
    cfg = AppConfig(
        udp_host="127.0.0.1",
        udp_port=free_port(socket.SOCK_DGRAM),
        http_host="127.0.0.1",
        http_port=free_port(socket.SOCK_STREAM),
        web_root=str(web_root),
    )
    b = Backend(cfg, keyboard=FakeKeyboard())
    b.start()
    yield b
    b.shutdown()


def run(coro):
    return asyncio.run(coro)


def test_static_files_and_spa_fallback(backend: Backend):
    base = f"http://127.0.0.1:{backend.config.http_port}"

    async def go():
        async with aiohttp.ClientSession() as s:
            async with s.get(base + "/") as r:
                assert r.status == 200 and "dash" in await r.text()
            async with s.get(base + "/assets/app.js") as r:
                assert r.status == 200 and "immutable" in r.headers["Cache-Control"]
            async with s.get(base + "/maps/map.webp") as r:
                assert r.status == 200 and r.headers["Content-Type"] == "image/webp"
            async with s.get(base + "/some/client/route") as r:
                assert r.status == 200 and "dash" in await r.text()
            async with s.get(base + "/missing.js") as r:
                assert r.status == 404
            async with s.get(base + "/..%2f..%2fpyproject.toml") as r:
                assert r.status == 404
            async with s.get(base + "/api/status") as r:
                body = await r.json()
                assert body["server"]["port"] == backend.config.http_port

    run(go())


def test_udp_to_websocket(backend: Backend):
    backend.start_udp().result(5)
    assert backend.snapshot().udp_running
    url = f"ws://127.0.0.1:{backend.config.http_port}/ws"

    async def go():
        async with aiohttp.ClientSession() as s, s.ws_connect(url) as ws:
            hello = json.loads((await ws.receive(timeout=5)).data)
            assert hello["type"] == "hello" and hello["status"]["udp"]["running"]

            sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            for i in range(5):
                sock.sendto(build_packet(i * 0.1), ("127.0.0.1", backend.config.udp_port))
            sock.close()

            deadline = time.monotonic() + 5
            while time.monotonic() < deadline:
                msg = json.loads((await ws.receive(timeout=5)).data)
                if msg["type"] == "telemetry":
                    assert msg["data"]["format"] == "fh_dash"
                    assert msg["data"]["carPerformanceIndex"] == 850
                    return
            pytest.fail("no telemetry received")

    run(go())
    snap = backend.snapshot()
    assert snap.udp_packets >= 1
    backend.stop_udp().result(5)
    assert not backend.snapshot().udp_running


def test_udp_port_in_use_reports_error(backend: Backend):
    blocker = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    blocker.bind(("127.0.0.1", backend.config.udp_port))
    try:
        with pytest.raises(OSError):
            backend.start_udp().result(5)
        snap = backend.snapshot()
        assert not snap.udp_running and snap.udp_error
    finally:
        blocker.close()


def test_websocket_rejects_cross_origin(backend: Backend):
    port = backend.config.http_port
    url = f"ws://127.0.0.1:{port}/ws"

    async def go():
        async with aiohttp.ClientSession() as s:
            # Same origin as the served dashboard: accepted.
            async with s.ws_connect(url, origin=f"http://127.0.0.1:{port}") as ws:
                assert json.loads((await ws.receive(timeout=5)).data)["type"] == "hello"
            # Any other page (or port) must not be able to read the stream.
            for origin in ("http://evil.example", f"http://127.0.0.1:{port + 1}", "null"):
                with pytest.raises(aiohttp.WSServerHandshakeError) as exc:
                    await s.ws_connect(url, origin=origin)
                assert exc.value.status == 403

    run(go())


def test_websocket_relays_allowed_key_presses(backend: Backend, caplog: pytest.LogCaptureFixture):
    caplog.set_level(logging.INFO, logger="forza_infotainment.server.hub")
    keyboard = backend.keyboard
    assert isinstance(keyboard, FakeKeyboard)
    url = f"ws://127.0.0.1:{backend.config.http_port}/ws"

    async def go():
        async with aiohttp.ClientSession() as s, s.ws_connect(url) as ws:
            hello = json.loads((await ws.receive(timeout=5)).data)
            assert hello["status"]["input"]["keyRelay"] is True
            await ws.send_json({"type": "keyPress", "key": "E"})  # normalised to "e"
            for key in ("enter", "", 5, None, "\n", "ctrl"):  # never relayed
                await ws.send_json({"type": "keyPress", "key": key})
            await ws.send_json({"type": "keyPress", "key": "e"})  # still held: dropped
            await asyncio.sleep(0.2)
            await ws.send_json({"type": "keyPress", "key": "q"})
            await ws.send_json({"type": "ping"})  # handled after the press request
            assert json.loads((await ws.receive(timeout=5)).data)["type"] == "pong"
            await asyncio.sleep(0.1)

    run(go())
    assert keyboard.pressed == ["e", "q"]
    # Every message from the web app is logged, including the ones that are ignored.
    logged = [r.getMessage() for r in caplog.records if r.getMessage().startswith("WebSocket message from")]
    assert any(m.endswith('{"type":"keyPress","key":"E"}') for m in logged)
    assert any(m.endswith('{"type":"keyPress","key":"enter"}') for m in logged)
    assert any(m.endswith('{"type":"ping"}') for m in logged)


def test_describe_client_message_is_one_safe_line():
    assert describe_client_message({"type": "keyPress", "key": "e"}) == '{"type":"keyPress","key":"e"}'
    sneaky = describe_client_message({"type": "x\nFAKE LOG LINE", "k": "é"})
    assert "\n" not in sneaky and sneaky.isascii()
    assert len(describe_client_message({"type": "x" * 1000})) == 200


def test_normalize_key():
    assert normalize_key("Q") == "q"
    assert normalize_key("7") == "7"
    for bad in ("", "qq", " ", "\r", "é", None, 1, ["e"]):
        assert normalize_key(bad) is None
