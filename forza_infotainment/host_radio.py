"""Radio playback on the host machine, for web clients that ask for it.

The web app owns the radio: it picks the station and decides play, pause and volume. Normally it plays the stream
itself. With Settings → Features → "Play radio on the host PC" on, it sends its wanted state instead
(``{"type": "radio", "url": ..., "volume": ..., "muted": ...}``) and the host only plays that URL. The host reports
what its player is doing (``{"type": "radio", "status": ..., "url": ...}``) to every client.

Playback needs the Qt desktop app (``ui/radio_player.py``); headless runs get :class:`NullRadioPlayer`, which reports
itself unavailable and answers every play request with an error.

Any LAN client that can reach ``/ws`` can ask the host to stream a URL, so only ``http``/``https`` URLs of a bounded
length are accepted (the media backend also understands ``file:`` and other schemes, which must never be reachable).
"""

from __future__ import annotations

import logging
import math
from dataclasses import dataclass
from typing import Any, Callable, Literal, Protocol
from urllib.parse import urlsplit

log = logging.getLogger(__name__)

RadioStatus = Literal["idle", "loading", "playing", "error"]
MAX_URL_CHARS = 2048


@dataclass(frozen=True)
class RadioCommand:
    """What a web client wants the host to play. ``url=None`` means stop."""

    url: str | None
    volume: float = 1.0  # 0..1, linear (same as HTMLMediaElement.volume)
    muted: bool = False


@dataclass(frozen=True)
class RadioState:
    """What the host player is doing, as sent to web clients."""

    status: RadioStatus = "idle"
    url: str | None = None

    def to_message(self) -> dict[str, Any]:
        return {"type": "radio", "status": self.status, "url": self.url}


StateListener = Callable[[RadioState], None]


def _valid_url(value: str) -> bool:
    if len(value) > MAX_URL_CHARS or any(c.isspace() or ord(c) < 32 for c in value):
        return False
    try:
        parts = urlsplit(value)
    except ValueError:
        return False
    return parts.scheme in ("http", "https") and bool(parts.hostname)


def parse_radio_command(msg: dict[str, Any]) -> RadioCommand | None:
    """The command in a client ``radio`` message, or ``None`` if it is malformed."""
    url = msg.get("url")
    if url is not None and not (isinstance(url, str) and _valid_url(url)):
        return None
    volume = msg.get("volume", 1.0)
    if isinstance(volume, bool) or not isinstance(volume, (int, float)) or not math.isfinite(volume):
        return None
    muted = msg.get("muted", False)
    if not isinstance(muted, bool):
        return None
    return RadioCommand(url=url, volume=min(1.0, max(0.0, float(volume))), muted=muted)


class RadioPlayer(Protocol):
    @property
    def available(self) -> bool: ...

    def set_state_listener(self, listener: StateListener | None) -> None:
        """Called with every new :class:`RadioState`, from whichever thread the player runs on."""

    def apply(self, command: RadioCommand) -> None:
        """Play, stop or change the volume. Thread-safe and non-blocking."""


class NullRadioPlayer:
    """Used where the host can't play audio (headless runs); every play request ends in ``error``."""

    available = False

    def __init__(self) -> None:
        self._listener: StateListener | None = None
        self._warned = False

    def set_state_listener(self, listener: StateListener | None) -> None:
        self._listener = listener

    def apply(self, command: RadioCommand) -> None:
        if command.url is not None and not self._warned:
            self._warned = True
            log.warning("Radio playback on the host was requested, but it needs the desktop app (not --headless)")
        if self._listener is not None:
            self._listener(RadioState("error", command.url) if command.url else RadioState())
