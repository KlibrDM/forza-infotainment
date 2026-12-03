"""Per-car records sent by the web app: field definitions and validation (pure, no I/O).

The web app decides what counts as a record and shows it; the host only stores what it
receives, so the screen and the database never disagree. Records are kept per car ordinal
**and rating** (the car's performance index, PI), because upgrades change what a car can do.
Every record is optional: ``NULL`` (JSON ``null``) means "not recorded yet", and sending
``null`` clears one.

``STAT_FIELDS`` drives validation, the SQL column lists, the JSON keys and the log lines.
To add a record, add a field here and its column to the ``car_stats`` table in ``database.py``.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Any

# Anything faster is a glitch (respawn, teleport, corrupt packet), not a record. ~720 km/h.
MAX_PLAUSIBLE_SPEED_MPS = 200.0


@dataclass(frozen=True)
class StatField:
    key: str  # JSON key (camelCase)
    column: str  # car_stats column
    minimum: float
    maximum: float
    unit: str  # "m/s" (logged as km/h), "s" or "" (plain number)


# Performance index (PI) the records were set at: part of the key, not a record.
# Forza's PI goes up to 999 (X class); the range leaves a little room.
MAX_RATING = 1000

# In table column order (after ``ordinal`` and ``rating``). Times are in seconds, speeds in m/s.
STAT_FIELDS: tuple[StatField, ...] = (
    StatField("topSpeedMps", "top_speed_mps", 0.0, MAX_PLAUSIBLE_SPEED_MPS, "m/s"),
    StatField("zeroSixtyTime", "zero_sixty_time", 0.01, 120.0, "s"),  # 0-60 mph
    StatField("zeroHundredTime", "zero_hundred_time", 0.01, 240.0, "s"),  # 0-100 mph
    StatField("quarterMileTime", "quarter_mile_time", 0.01, 600.0, "s"),
    StatField("quarterMileSpeedMps", "quarter_mile_speed_mps", 0.0, MAX_PLAUSIBLE_SPEED_MPS, "m/s"),
)

FIELDS_BY_KEY = {f.key: f for f in STAT_FIELDS}
FIELDS_BY_COLUMN = {f.column: f for f in STAT_FIELDS}
STAT_COLUMNS = tuple(f.column for f in STAT_FIELDS)

# Records that belong together: the speed at the end of the quarter mile is only meaningful
# with the time of that run, so both are always sent (and stored) together.
TIED_KEYS: tuple[tuple[str, str], ...] = (("quarterMileTime", "quarterMileSpeedMps"),)


class StatsError(ValueError):
    """The request body is not a valid stats update."""


def parse_rating(raw: str) -> int:
    """Validate the ``{rating}`` path segment: a whole number from 0 to ``MAX_RATING``."""
    if not (raw.isascii() and raw.isdigit()) or len(raw) > 4 or int(raw) > MAX_RATING:
        raise StatsError(f"rating must be a whole number from 0 to {MAX_RATING}")
    return int(raw)


def parse_stats_update(body: Any) -> dict[str, float | None]:
    """Validate a ``PUT /api/cars/{ordinal}/stats/{rating}`` body. Returns ``{column: value}``.

    Every key must be a known record and every value ``null`` or a finite number within
    its limits, so a typo in the web app fails loudly instead of being dropped. Tied
    records (``TIED_KEYS``) must be sent together.
    """
    if not isinstance(body, dict) or not body:
        raise StatsError("expected a JSON object with at least one record")
    for a, b in TIED_KEYS:
        if (a in body) != (b in body):
            raise StatsError(f"{a} and {b} must be sent together")
    out: dict[str, float | None] = {}
    for key, value in body.items():
        field = FIELDS_BY_KEY.get(key)
        if field is None:
            raise StatsError(f"unknown record {key!r}")
        if value is None:
            out[field.column] = None
            continue
        if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
            raise StatsError(f"{key} must be a number or null")
        if not field.minimum <= value <= field.maximum:
            raise StatsError(f"{key} must be between {field.minimum:g} and {field.maximum:g}")
        out[field.column] = float(value)
    return out


def format_stat(column: str, value: float | None) -> str:
    """Human-readable value for log lines, e.g. ``"216.0 km/h"`` or ``"4.21 s"``."""
    if value is None:
        return "none"
    unit = FIELDS_BY_COLUMN[column].unit
    if unit == "m/s":
        return f"{value * 3.6:.1f} km/h"
    if unit == "s":
        return f"{value:.2f} s"
    return f"{value:g}"
