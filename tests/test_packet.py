import math
import struct
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

from forza_infotainment.telemetry.packet import FORMATS, PacketError, decode, detect_format  # noqa: E402
from simulate_forza import build_packet  # noqa: E402


def test_known_format_sizes():
    assert FORMATS["sled"].size == 232
    assert FORMATS["fm7_dash"].size == 311
    assert FORMATS["fh_dash"].size == 324
    assert FORMATS["fm2023_dash"].size == 331


@pytest.mark.parametrize("name", sorted(FORMATS))
def test_detect_by_size(name):
    assert detect_format(FORMATS[name].size).name == name


def test_horizon_packet_roundtrip():
    data = build_packet(10.0, "fh_dash")
    p = decode(data)
    assert p["format"] == "fh_dash"
    assert p["isRaceOn"] is True
    assert p["engineMaxRpm"] == 8000.0
    assert p["carPerformanceIndex"] == 850
    assert p["derived"]["carClass"] == "S1"
    assert p["derived"]["drivetrain"] == "AWD"
    assert p["derived"]["speedKmh"] == pytest.approx(p["speed"] * 3.6, abs=0.01)
    assert p["derived"]["gear"] in {"1", "2", "3", "4", "5", "6"}
    assert set(p["derived"]["tireTempC"]) == {"FrontLeft", "FrontRight", "RearLeft", "RearRight"}


def test_horizon_offsets_skip_twelve_bytes():
    """Dash fields in FH packets start at byte 244 (232 sled + 12 unknown)."""
    data = bytearray(324)
    struct.pack_into("<f", data, 244 + 12, 42.5)  # speed is 4th dash float
    struct.pack_into("<B", data, 244 + 70 + 5, 3)  # gear (after u16 lap + 5 u8)
    p = decode(bytes(data))
    assert p["speed"] == 42.5
    assert p["gear"] == 3


def test_unknown_larger_packet_uses_horizon_layout():
    data = build_packet(1.0, "fh_dash") + b"\x00" * 16
    p = decode(data)
    assert p["format"] == "fh_dash"
    assert p["packetSize"] == 340


def test_sled_derives_speed_from_velocity():
    data = bytearray(232)
    struct.pack_into("<fff", data, 32, 3.0, 0.0, 4.0)  # velocity X/Y/Z
    p = decode(bytes(data))
    assert p["derived"]["speedKmh"] == pytest.approx(18.0)
    assert "gear" not in p["derived"]


def test_rejects_short_packets():
    with pytest.raises(PacketError):
        decode(b"\x00" * 100)


def test_forced_format_too_short():
    with pytest.raises(PacketError):
        decode(b"\x00" * 311, preferred="fh_dash")


def test_non_finite_floats_are_sanitized():
    data = bytearray(build_packet(1.0))
    struct.pack_into("<f", data, 8, math.nan)  # engineMaxRpm
    p = decode(bytes(data))
    assert p["engineMaxRpm"] == 0.0
    assert p["derived"]["rpmRatio"] == 0.0
