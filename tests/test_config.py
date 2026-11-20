"""Config loading must be strict: the JSON file is user-editable."""

import pytest

from forza_infotainment.config import AppConfig
from forza_infotainment.server.hub import origin_matches_host


@pytest.mark.parametrize(
    ("raw", "expected"),
    [(True, True), (False, False), ("true", True), ("false", False), (" FALSE ", False),
     ("no", False), (1, False), (0, False), (None, False), ([], False)],
)
def test_udp_autostart_parsing(raw, expected):
    # Anything that isn't clearly a boolean falls back to the default (False).
    assert AppConfig.from_dict({"udp_autostart": raw}).udp_autostart is expected


def test_numeric_fields_reject_booleans_and_fractions():
    assert AppConfig.from_dict({"udp_port": True}).udp_port == AppConfig().udp_port
    assert AppConfig.from_dict({"udp_port": 5300.5}).udp_port == AppConfig().udp_port
    assert AppConfig.from_dict({"udp_port": 5301.0}).udp_port == 5301
    assert AppConfig.from_dict({"udp_port": "5302"}).udp_port == 5302
    assert AppConfig.from_dict({"ws_max_rate_hz": False}).ws_max_rate_hz == AppConfig().ws_max_rate_hz


@pytest.mark.parametrize(
    ("origin", "host", "ok"),
    [
        ("http://localhost:8080", "localhost:8080", True),
        ("http://LocalHost:8080", "localhost:8080", True),
        ("http://192.168.1.20:8080", "192.168.1.20:8080", True),
        ("http://example.com", "example.com:80", True),
        ("http://[::1]:8080", "[::1]:8080", True),
        ("http://localhost:5173", "localhost:8080", False),
        ("http://evil.example", "192.168.1.20:8080", False),
        ("null", "localhost:8080", False),
        ("file://", "localhost:8080", False),
        ("http://localhost:99999", "localhost:8080", False),
    ],
)
def test_origin_matches_host(origin, host, ok):
    assert origin_matches_host(origin, host) is ok
