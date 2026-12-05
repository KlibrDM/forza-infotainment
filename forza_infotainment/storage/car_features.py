"""Parsing and validation of the bundled car feature list (pure, no I/O).

The list says what the game's "Toggle Convertible" key does in a car: open or close the roof
(``convertible``), switch track mode on or off (``track``) or switch drift mode on or off (``drift``);
the game uses the same key for all three. Cars not listed have none, and the web app hides its toggle
button for them.

The file is a JSON object mapping a car ordinal (as a string, like the car list) to its type,
e.g. ``{"3823": "convertible", "3629": "track", "3827": "drift"}``. It is maintained by hand in this
repository. This module is the only gate for the types: the ``car_features`` table has no constraint
on them, so a new type needs no schema change.
"""

from __future__ import annotations

import json
from typing import Any

from forza_infotainment.storage.car_list import parse_ordinal

MAX_BYTES = 512 * 1024
FEATURE_TYPES = ("convertible", "track", "drift")


class CarFeaturesError(ValueError):
    """The car feature list could not be used (bad JSON, wrong shape, bad entries)."""


def parse_car_features(raw: bytes | str) -> dict[int, str]:
    """Parse and validate a car feature file into ``{ordinal: type}``. Raises :class:`CarFeaturesError`.

    The file ships with the app, so a bad entry rejects the whole file (the database keeps the
    last good list) rather than being skipped quietly.
    """
    if isinstance(raw, str):
        raw = raw.encode("utf-8")
    if len(raw) > MAX_BYTES:
        raise CarFeaturesError(f"car feature list is too large ({len(raw)} bytes)")
    try:
        data: Any = json.loads(raw.decode("utf-8-sig"))
    except (UnicodeDecodeError, ValueError) as exc:
        raise CarFeaturesError(f"car feature list is not valid JSON: {exc}") from exc
    if not isinstance(data, dict):
        raise CarFeaturesError("car feature list must be a JSON object of ordinal -> type")

    features: dict[int, str] = {}
    for key, value in data.items():
        ordinal = parse_ordinal(key)
        if ordinal is None:
            raise CarFeaturesError(f"invalid car ordinal {key!r}")
        if value not in FEATURE_TYPES:
            raise CarFeaturesError(f"car {ordinal}: type must be one of {', '.join(FEATURE_TYPES)}, not {value!r}")
        if ordinal in features:
            raise CarFeaturesError(f"car {ordinal} is listed more than once")
        features[ordinal] = value
    return features
