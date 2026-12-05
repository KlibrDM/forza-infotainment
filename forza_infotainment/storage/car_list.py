"""Parsing and validation of the community FH6 car ordinal list (pure, no I/O).

The list is a JSON object mapping a display name to the game's car ordinal, with the
ordinal as a string, e.g. ``{"2012 Nissan GT-R": "2002"}``. It comes from a
community-maintained gist (MIT, see ``data/fh6_car_ordinals.LICENSE.txt``) whose author
extracted the ids from the game files. It is not an official Forza source.

Remote copies are untrusted input: every entry is checked and a list that is
suspiciously small is rejected as a whole, so a truncated or vandalised file can
never shrink the local database.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from typing import Any

MAX_BYTES = 2 * 1024 * 1024
MAX_NAME_LENGTH = 120
MAX_ORDINAL = 2**31 - 1
# The FH6 list has ~690 cars. A remote copy far below that is treated as broken.
MIN_REMOTE_ENTRIES = 300

_YEAR = re.compile(r"^((?:19|20)\d{2})\b")
_CONTROL = re.compile(r"[\x00-\x1f\x7f]")


class CarListError(ValueError):
    """The car list could not be used (bad JSON, wrong shape, too few entries)."""


@dataclass(frozen=True)
class CarList:
    cars: dict[int, str]  # ordinal -> display name
    skipped: int = 0  # entries that failed validation
    duplicates: list[int] = field(default_factory=list)  # ordinals listed under more than one name


def parse_car_list(raw: bytes | str, min_entries: int = 1) -> CarList:
    """Parse and validate a car list file. Raises :class:`CarListError`."""
    if isinstance(raw, str):
        raw = raw.encode("utf-8")
    if len(raw) > MAX_BYTES:
        raise CarListError(f"car list is too large ({len(raw)} bytes)")
    try:
        data: Any = json.loads(raw.decode("utf-8-sig"))
    except (UnicodeDecodeError, ValueError) as exc:
        raise CarListError(f"car list is not valid JSON: {exc}") from exc
    if not isinstance(data, dict):
        raise CarListError("car list must be a JSON object of name -> ordinal")

    cars: dict[int, str] = {}
    duplicates: list[int] = []
    skipped = 0
    for name, value in data.items():
        ordinal = parse_ordinal(value)
        clean = _name(name)
        if ordinal is None or clean is None:
            skipped += 1
            continue
        if ordinal in cars:
            # Keep the first name; the list is maintained by hand, so report rather than guess.
            duplicates.append(ordinal)
            continue
        cars[ordinal] = clean

    if len(cars) < min_entries:
        raise CarListError(f"car list has only {len(cars)} valid entries (expected at least {min_entries})")
    return CarList(cars=cars, skipped=skipped, duplicates=duplicates)


def split_year(name: str) -> int | None:
    """Model year from a name such as ``"1969 Toyota 2000 GT"``, if it starts with one."""
    match = _YEAR.match(name)
    return int(match.group(1)) if match else None


def parse_ordinal(value: Any) -> int | None:
    """A car ordinal from a JSON value (an int or a decimal string), or None if it is not a valid one."""
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        number = value
    elif isinstance(value, str) and value.strip().isdecimal() and len(value.strip()) <= 10:
        number = int(value.strip())
    else:
        return None
    # Ordinal 0 is what the game sends when no car is loaded.
    return number if 0 < number <= MAX_ORDINAL else None


def _name(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    name = " ".join(value.split())
    if not name or len(name) > MAX_NAME_LENGTH or _CONTROL.search(name):
        return None
    return name
