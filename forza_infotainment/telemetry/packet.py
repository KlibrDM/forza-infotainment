"""Decoder for Forza "Data Out" UDP packets.

Forza titles send little-endian packets in a handful of fixed layouts that are
distinguished by their length:

=============  =====  ==========================================================
format         bytes  layout
=============  =====  ==========================================================
sled             232  Sled block only (FM7 "Sled" mode)
fm7_dash         311  Sled + Dash (Forza Motorsport 7)
fh_dash          324  Sled + 12 Horizon-only bytes + Dash + 1 pad (FH4 / FH5)
fm2023_dash      331  Sled + Dash + tire wear + track ordinal (Forza Motorsport)
=============  =====  ==========================================================

Forza Horizon 6 is expected to keep the Horizon layout. Because the exact FH6
packet size is not guaranteed, any unknown packet that is at least 324 bytes
is decoded with the Horizon layout (``auto`` mode), and the layout can be forced
through the ``packet_format`` setting.

Output keys are camelCase so they can be consumed directly by the web app.
"""

from __future__ import annotations

import math
import struct
from dataclasses import dataclass
from typing import Any

WHEELS = ("FrontLeft", "FrontRight", "RearLeft", "RearRight")


def _wheels(prefix: str, fmt: str) -> list[tuple[str, str]]:
    return [(f"{prefix}{w}", fmt) for w in WHEELS]


SLED_FIELDS: list[tuple[str, str]] = [
    ("isRaceOn", "i"),
    ("timestampMs", "I"),
    ("engineMaxRpm", "f"),
    ("engineIdleRpm", "f"),
    ("currentEngineRpm", "f"),
    ("accelerationX", "f"),
    ("accelerationY", "f"),
    ("accelerationZ", "f"),
    ("velocityX", "f"),
    ("velocityY", "f"),
    ("velocityZ", "f"),
    ("angularVelocityX", "f"),
    ("angularVelocityY", "f"),
    ("angularVelocityZ", "f"),
    ("yaw", "f"),
    ("pitch", "f"),
    ("roll", "f"),
    *_wheels("normalizedSuspensionTravel", "f"),
    *_wheels("tireSlipRatio", "f"),
    *_wheels("wheelRotationSpeed", "f"),
    *_wheels("wheelOnRumbleStrip", "i"),
    *_wheels("wheelInPuddleDepth", "f"),
    *_wheels("surfaceRumble", "f"),
    *_wheels("tireSlipAngle", "f"),
    *_wheels("tireCombinedSlip", "f"),
    *_wheels("suspensionTravelMeters", "f"),
    ("carOrdinal", "i"),
    ("carClass", "i"),
    ("carPerformanceIndex", "i"),
    ("drivetrainType", "i"),
    ("numCylinders", "i"),
]

DASH_FIELDS: list[tuple[str, str]] = [
    ("positionX", "f"),
    ("positionY", "f"),
    ("positionZ", "f"),
    ("speed", "f"),
    ("power", "f"),
    ("torque", "f"),
    *_wheels("tireTemp", "f"),
    ("boost", "f"),
    ("fuel", "f"),
    ("distanceTraveled", "f"),
    ("bestLap", "f"),
    ("lastLap", "f"),
    ("currentLap", "f"),
    ("currentRaceTime", "f"),
    ("lapNumber", "H"),
    ("racePosition", "B"),
    ("accel", "B"),
    ("brake", "B"),
    ("clutch", "B"),
    ("handBrake", "B"),
    ("gear", "B"),
    ("steer", "b"),
    ("normalizedDrivingLine", "b"),
    ("normalizedAIBrakeDifference", "b"),
]

FM2023_EXTRA_FIELDS: list[tuple[str, str]] = [
    *_wheels("tireWear", "f"),
    ("trackOrdinal", "i"),
]


@dataclass(frozen=True)
class PacketFormat:
    name: str
    description: str
    struct: struct.Struct
    names: tuple[str, ...]

    @property
    def size(self) -> int:
        return self.struct.size


def _build(name: str, description: str, *parts: list[tuple[str, str]] | str) -> PacketFormat:
    fmt = "<"
    names: list[str] = []
    for part in parts:
        if isinstance(part, str):  # raw padding such as "12x"
            fmt += part
            continue
        for field_name, code in part:
            fmt += code
            names.append(field_name)
    return PacketFormat(name, description, struct.Struct(fmt), tuple(names))


FORMATS: dict[str, PacketFormat] = {
    f.name: f
    for f in (
        _build("sled", "Sled (232 B)", SLED_FIELDS),
        _build("fm7_dash", "Motorsport 7 Dash (311 B)", SLED_FIELDS, DASH_FIELDS),
        _build("fh_dash", "Horizon Dash (324 B)", SLED_FIELDS, "12x", DASH_FIELDS, "x"),
        _build("fm2023_dash", "Motorsport Dash (331 B)", SLED_FIELDS, DASH_FIELDS, FM2023_EXTRA_FIELDS),
    )
}
_BY_SIZE = {f.size: f for f in FORMATS.values()}

# Forza Horizon 6 classes by PI: (class, highest PI). Keep in step with classFromPi in
# web/src/features/vehicle/lib/carClass.ts.
FH6_CLASS_MAX_PI = (("D", 400), ("C", 500), ("B", 600), ("A", 700), ("S1", 800), ("S2", 900), ("R", 998), ("X", 999))
# The game's class number, used only when the PI is out of range (zeroed packets while paused). FH6's numbering is
# assumed to follow the class order (R before X); not confirmed.
CAR_CLASSES = {0: "D", 1: "C", 2: "B", 3: "A", 4: "S1", 5: "S2", 6: "R", 7: "X"}
DRIVETRAINS = {0: "FWD", 1: "RWD", 2: "AWD"}


def class_from_pi(pi: int) -> str | None:
    """FH6 performance class for a PI, or None outside 1-999."""
    if pi <= 0:
        return None
    return next((cls for cls, max_pi in FH6_CLASS_MAX_PI if pi <= max_pi), None)


class PacketError(ValueError):
    """Raised when a datagram cannot be decoded."""


def detect_format(size: int, preferred: str = "auto") -> PacketFormat:
    if preferred != "auto":
        fmt = FORMATS.get(preferred)
        if fmt is None:
            raise PacketError(f"unknown packet format {preferred!r}")
        if size < fmt.size:
            raise PacketError(f"packet of {size} B is shorter than {fmt.name} ({fmt.size} B)")
        return fmt
    fmt = _BY_SIZE.get(size)
    if fmt is not None:
        return fmt
    horizon = FORMATS["fh_dash"]
    if size >= horizon.size:
        return horizon  # unknown, larger Horizon packet (e.g. a newer FH title)
    raise PacketError(f"unsupported packet size {size} B")


def _clean(value: Any) -> Any:
    if isinstance(value, float):
        if not math.isfinite(value):
            return 0.0
        return round(value, 4)
    return value


def _gear_label(gear: int) -> str:
    if gear == 0:
        return "R"
    if gear >= 11:
        return "N"
    return str(gear)


def _f_to_c(value: float) -> float:
    return round((value - 32.0) * 5.0 / 9.0, 1)


def decode(data: bytes, preferred: str = "auto") -> dict[str, Any]:
    """Decode one datagram into a JSON-friendly dict.

    The returned dict holds every raw field plus ``format``, ``packetSize`` and
    a ``derived`` block with unit conversions useful for a dashboard.
    """
    fmt = detect_format(len(data), preferred)
    try:
        values = fmt.struct.unpack_from(data)
    except struct.error as exc:  # pragma: no cover - guarded by detect_format
        raise PacketError(str(exc)) from exc

    out: dict[str, Any] = {name: _clean(v) for name, v in zip(fmt.names, values)}
    out["isRaceOn"] = bool(out["isRaceOn"])
    out["format"] = fmt.name
    out["packetSize"] = len(data)
    out["derived"] = _derive(out)
    return out


def _derive(p: dict[str, Any]) -> dict[str, Any]:
    d: dict[str, Any] = {
        "carClass": class_from_pi(p["carPerformanceIndex"])
        or CAR_CLASSES.get(p["carClass"], str(p["carClass"])),
        "drivetrain": DRIVETRAINS.get(p["drivetrainType"], str(p["drivetrainType"])),
        "rpmRatio": round(p["currentEngineRpm"] / p["engineMaxRpm"], 4) if p["engineMaxRpm"] > 0 else 0.0,
    }
    if "speed" not in p:  # Sled-only packet: derive speed from velocity
        speed = math.sqrt(p["velocityX"] ** 2 + p["velocityY"] ** 2 + p["velocityZ"] ** 2)
    else:
        speed = p["speed"]
    d["speedKmh"] = round(speed * 3.6, 2)
    d["speedMph"] = round(speed * 2.236936, 2)

    if "power" in p:
        d.update(
            powerKw=round(p["power"] / 1000.0, 2),
            powerHp=round(p["power"] / 745.6999, 2),
            torqueNm=round(p["torque"], 2),
            boostPsi=round(p["boost"], 2),
            gear=_gear_label(p["gear"]),
            throttle=round(p["accel"] / 255.0, 4),
            brake=round(p["brake"] / 255.0, 4),
            clutch=round(p["clutch"] / 255.0, 4),
            handBrake=round(p["handBrake"] / 255.0, 4),
            steer=round(p["steer"] / 127.0, 4),
            tireTempC={w: _f_to_c(p[f"tireTemp{w}"]) for w in WHEELS},
        )
    return d
