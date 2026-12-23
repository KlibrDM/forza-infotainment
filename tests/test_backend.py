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
from forza_infotainment.host_radio import (  # noqa: E402
    MAX_URL_CHARS,
    RadioCommand,
    RadioState,
    parse_radio_command,
)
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


class FakeRadioPlayer:
    """Records radio commands and reports them as playing at once, so tests never play real audio."""

    available = True

    def __init__(self) -> None:
        self.commands: list[RadioCommand] = []
        self._listener = None

    def set_state_listener(self, listener) -> None:
        self._listener = listener

    def apply(self, command: RadioCommand) -> None:
        self.commands.append(command)
        if self._listener is not None:
            self._listener(RadioState("playing", command.url) if command.url else RadioState())


def make_config(web_root: Path, tmp_path: Path) -> AppConfig:
    return AppConfig(
        udp_host="127.0.0.1",
        udp_port=free_port(socket.SOCK_DGRAM),
        udp_autostart=False,  # tests start the listener themselves
        http_host="127.0.0.1",
        http_port=free_port(socket.SOCK_STREAM),
        web_root=str(web_root),
        # Never touch the real user database or the network from tests.
        database_path=str(tmp_path / "data.db"),
        car_list_auto_update=False,
    )


@pytest.fixture
def backend(web_root: Path, tmp_path: Path):
    b = Backend(make_config(web_root, tmp_path), keyboard=FakeKeyboard(), radio=FakeRadioPlayer())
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


def test_car_api_stores_stats_from_the_web_app_only(backend: Backend):
    backend.start_udp().result(5)
    base = f"http://127.0.0.1:{backend.config.http_port}"
    same_origin = {"Origin": base}
    # Telemetry alone must never create records: only the web app writes them.
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    for i in range(20):
        sock.sendto(build_packet(i * 0.5), ("127.0.0.1", backend.config.udp_port))
    sock.close()
    deadline = time.monotonic() + 5
    while time.monotonic() < deadline and backend.snapshot().udp_packets < 20:
        time.sleep(0.05)

    async def go():
        async with aiohttp.ClientSession() as s:
            async with s.get(base + "/api/cars") as r:
                body = await r.json()
                assert r.status == 200 and body["available"] and body["source"] == "bundled"
                assert body["count"] == len(body["cars"]) > 300
                assert {"ordinal": 2002, "name": "2012 Nissan GT-R", "year": 2012} in body["cars"]
            async with s.get(base + "/api/cars/3001") as r:
                car = await r.json()
                assert car["stats"] == []
                assert car["ordinal"] == 3001 and set(car) == {"ordinal", "name", "year", "known", "toggle", "stats"}
                assert car["toggle"] is None
            # The bundled feature list is imported on startup.
            async with s.get(base + "/api/cars/3823") as r:
                assert (await r.json())["toggle"] == "convertible"
            async with s.get(base + "/api/cars/3629") as r:
                assert (await r.json())["toggle"] == "track"
            async with s.get(base + "/api/cars/3827") as r:
                assert (await r.json())["toggle"] == "drift"
            async with s.get(base + "/api/stats") as r:
                assert (await r.json())["cars"] == []

            stats_url = base + "/api/cars/2002/stats/850"
            async with s.put(stats_url, json={"topSpeedMps": 70.5}, headers=same_origin) as r:
                assert r.status == 200
                saved = await r.json()
                assert saved == {
                    "rating": 850,
                    "topSpeedMps": 70.5,
                    "zeroSixtyTime": None,
                    "zeroHundredTime": None,
                    "quarterMileTime": None,
                    "quarterMileSpeedMps": None,
                    "createdAt": saved["createdAt"],
                    "updatedAt": saved["updatedAt"],
                }
            async with s.put(stats_url, json={"topSpeedMps": 60}) as r:  # no Origin: non-browser
                assert r.status == 200 and (await r.json())["topSpeedMps"] == 60
            # Another rating of the same car is a separate set of records.
            async with s.put(
                base + "/api/cars/2002/stats/700", json={"quarterMileTime": 12.5, "quarterMileSpeedMps": 50.0}
            ) as r:
                assert r.status == 200 and (await r.json())["rating"] == 700
            async with s.get(base + "/api/cars/2002") as r:
                stats = (await r.json())["stats"]
                assert [(x["rating"], x["topSpeedMps"], x["quarterMileTime"]) for x in stats] == [
                    (700, None, 12.5),
                    (850, 60, None),
                ]
            async with s.get(base + "/api/stats") as r:
                rows = (await r.json())["cars"]
                assert sorted((c["ordinal"], c["rating"], c["name"]) for c in rows) == [
                    (2002, 700, "2012 Nissan GT-R"),
                    (2002, 850, "2012 Nissan GT-R"),
                ]

            # Paged table for the Car stats screen
            async with s.get(base + "/api/stats/query") as r:
                body = await r.json()
                assert r.status == 200
                assert (body["total"], body["page"], body["pageSize"]) == (2, 1, 20)
                assert [(x["ordinal"], x["rating"], x["name"]) for x in body["rows"]] == [
                    (2002, 850, "2012 Nissan GT-R"),
                    (2002, 700, "2012 Nissan GT-R"),
                ]
                assert set(body["rows"][0]) == {"ordinal", "name", "rating", *saved}
            query = "/api/stats/query?classes=A&ordinal=2002&sort=topSpeedMps&order=asc&pageSize=5"
            async with s.get(base + query) as r:
                body = await r.json()
                assert [x["rating"] for x in body["rows"]] == [700] and body["total"] == 1
            async with s.get(base + "/api/stats/query?classes=Q") as r:
                assert r.status == 400 and "error" in await r.json()
            async with s.get(base + "/api/stats/query?sort=nope") as r:
                assert r.status == 400
            async with s.get(base + "/api/stats/cars") as r:
                assert (await r.json())["cars"] == [{"ordinal": 2002, "name": "2012 Nissan GT-R", "ratings": 2}]

            # Bad writes
            cases = [
                ({"json": {"topSpeed": 1}}, 400),  # unknown record
                ({"json": {"quarterMileTime": 12.0}}, 400),  # tied records sent alone
                ({"json": {"topSpeedMps": -1}}, 400),
                ({"data": b"{not json", "headers": {"Content-Type": "application/json"}}, 400),
                ({"data": b'{"topSpeedMps": 1}', "headers": {"Content-Type": "text/plain"}}, 415),  # form-style
                ({"json": {"topSpeedMps": 1}, "headers": {"Origin": "http://evil.example"}}, 403),
                ({"data": b"x" * 5000, "headers": {"Content-Type": "application/json"}}, 413),
            ]
            for kwargs, status in cases:
                async with s.put(stats_url, **kwargs) as r:
                    assert r.status == status, (kwargs, await r.text())
                    assert "error" in await r.json()
            async with s.put(base + "/api/cars/0/stats/850", json={"topSpeedMps": 1}) as r:
                assert r.status == 400
            for bad_rating in ("1001", "-5", "8.5", "x"):
                async with s.put(base + f"/api/cars/2002/stats/{bad_rating}", json={"topSpeedMps": 1}) as r:
                    assert r.status == 400, bad_rating
            async with s.put(base + "/api/cars/2002/stats", json={"topSpeedMps": 1}) as r:
                assert r.status == 404  # a rating is required
            async with s.get(base + "/api/cars/2002") as r:
                assert (await r.json())["stats"][1]["topSpeedMps"] == 60  # unchanged by the rejected writes

            for bad in ("0", "abc", "-1", "99999999999", "%D9%A3"):
                async with s.get(base + f"/api/cars/{bad}") as r:
                    assert r.status in (400, 404), bad
            async with s.get(base + "/api/nope") as r:
                assert r.status == 404 and (await r.json())["error"] == "not found"
            async with s.post(base + "/api/cars") as r:
                assert r.status in (404, 405)
            # Same-origin only: no CORS headers on the API.
            async with s.get(base + "/api/stats", headers={"Origin": "http://evil.example"}) as r:
                assert "Access-Control-Allow-Origin" not in r.headers
            async with s.options(
                stats_url,
                headers={"Origin": "http://evil.example", "Access-Control-Request-Method": "PUT"},
            ) as r:
                assert "Access-Control-Allow-Origin" not in r.headers

    run(go())
    snap = backend.snapshot()
    assert snap.cars_available and snap.car_count > 300 and snap.car_list_source == "bundled"


def test_stats_survive_a_restart(web_root: Path, tmp_path: Path):
    cfg = AppConfig(
        udp_host="127.0.0.1",
        udp_port=free_port(socket.SOCK_DGRAM),
        udp_autostart=False,  # tests start the listener themselves
        http_host="127.0.0.1",
        http_port=free_port(socket.SOCK_STREAM),
        web_root=str(web_root),
        database_path=str(tmp_path / "data.db"),
        car_list_auto_update=False,
    )
    url = f"http://127.0.0.1:{cfg.http_port}/api/cars/3001"

    async def put():
        async with aiohttp.ClientSession() as s, s.put(url + "/stats/600", json={"topSpeedMps": 42.0}) as r:
            assert r.status == 200

    first = Backend(cfg, keyboard=FakeKeyboard())
    first.start()
    try:
        run(put())
    finally:
        first.shutdown()

    second = Backend(cfg, keyboard=FakeKeyboard())
    second.start()
    try:

        async def get():
            async with aiohttp.ClientSession() as s, s.get(url) as r:
                assert (await r.json())["stats"][0]["topSpeedMps"] == 42.0

        run(get())
    finally:
        second.shutdown()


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
            assert json.loads((await ws.receive(timeout=5)).data)["type"] == "radio"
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


STREAM = "https://radio.example/stream.mp3"


async def receive_type(ws, kind: str) -> dict:
    """The next message of type ``kind`` (skips telemetry and status)."""
    while True:
        msg = json.loads((await ws.receive(timeout=5)).data)
        if msg["type"] == kind:
            return msg


def test_websocket_plays_the_radio_on_the_host(backend: Backend):
    radio = backend.radio
    assert isinstance(radio, FakeRadioPlayer)
    url = f"ws://127.0.0.1:{backend.config.http_port}/ws"

    async def go():
        async with aiohttp.ClientSession() as s:
            async with s.ws_connect(url) as phone, s.ws_connect(url) as tablet:
                hello = json.loads((await phone.receive(timeout=5)).data)
                assert hello["status"]["audio"]["hostRadio"] is True
                assert await receive_type(phone, "radio") == {"type": "radio", "status": "idle", "url": None}
                await receive_type(tablet, "radio")

                await phone.send_json({"type": "radio", "url": STREAM, "volume": 1.5, "muted": False})
                playing = {"type": "radio", "status": "playing", "url": STREAM}
                assert await receive_type(phone, "radio") == playing
                assert await receive_type(tablet, "radio") == playing  # every screen sees the host player

            # The screen going away never stops the music, and a new screen learns what is playing.
            async with s.ws_connect(url) as ws:
                await receive_type(ws, "hello")
                assert await receive_type(ws, "radio") == playing
                await ws.send_json({"type": "radio", "url": None, "volume": 0.3, "muted": True})
                assert await receive_type(ws, "radio") == {"type": "radio", "status": "idle", "url": None}

    run(go())
    assert radio.commands == [RadioCommand(STREAM, 1.0, False), RadioCommand(None, 0.3, True)]


def test_websocket_ignores_invalid_radio_requests(backend: Backend):
    radio = backend.radio
    assert isinstance(radio, FakeRadioPlayer)
    url = f"ws://127.0.0.1:{backend.config.http_port}/ws"
    bad = [
        {"url": "file:///C:/Windows/win.ini"},
        {"url": "ftp://radio.example/a.mp3"},
        {"url": "https:///no-host"},
        {"url": STREAM + "\nX"},
        {"url": 5},
        {"url": STREAM, "volume": "0.5"},
        {"url": STREAM, "volume": True},
        {"url": STREAM, "muted": "yes"},
    ]

    async def go():
        async with aiohttp.ClientSession() as s, s.ws_connect(url) as ws:
            for fields in bad:
                await ws.send_json({"type": "radio", **fields})
            await ws.send_json({"type": "ping"})
            await receive_type(ws, "pong")

    run(go())
    assert radio.commands == []


def test_headless_host_reports_radio_unavailable(web_root: Path, tmp_path: Path):
    b = Backend(make_config(web_root, tmp_path), keyboard=FakeKeyboard())  # no player: like --headless
    b.start()
    url = f"ws://127.0.0.1:{b.config.http_port}/ws"

    async def go():
        async with aiohttp.ClientSession() as s, s.ws_connect(url) as ws:
            hello = json.loads((await ws.receive(timeout=5)).data)
            assert hello["status"]["audio"]["hostRadio"] is False
            await receive_type(ws, "radio")
            await ws.send_json({"type": "radio", "url": STREAM, "volume": 0.5, "muted": False})
            assert await receive_type(ws, "radio") == {"type": "radio", "status": "error", "url": STREAM}

    try:
        run(go())
    finally:
        b.shutdown()


def test_parse_radio_command():
    assert parse_radio_command({"url": STREAM, "volume": 0.5, "muted": True}) == RadioCommand(STREAM, 0.5, True)
    assert parse_radio_command({"url": None}) == RadioCommand(None, 1.0, False)
    assert parse_radio_command({"url": "http://10.0.0.2:8000/live", "volume": -1}) == RadioCommand(
        "http://10.0.0.2:8000/live", 0.0, False
    )
    assert parse_radio_command({"url": "https://a.example/" + "x" * MAX_URL_CHARS}) is None
    assert parse_radio_command({"url": STREAM, "volume": float("nan")}) is None
    assert parse_radio_command({"url": "javascript:alert(1)"}) is None
