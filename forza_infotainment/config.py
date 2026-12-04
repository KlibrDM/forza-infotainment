"""Application settings, persisted as JSON in the user data directory."""

from __future__ import annotations

import json
import logging
import os
import tempfile
from dataclasses import asdict, dataclass, fields
from pathlib import Path
from typing import Any

from forza_infotainment.paths import default_config_path, default_database_path, default_web_root

log = logging.getLogger(__name__)

PACKET_FORMATS = ("auto", "fh_dash", "fm7_dash", "fm2023_dash", "sled")

# Community-maintained FH6 car ordinal list (MIT). Unpinned raw URL, so it always serves the
# newest revision. The file name contains spaces, which GitHub expects double-encoded.
DEFAULT_CAR_LIST_URL = (
    "https://gist.githubusercontent.com/HDR/0659d1717bc61504bf83750628963f4f/raw/"
    "Forza%2520Horizon%25206%2520Car%2520Ordinals.json"
)


def _coerce(value: Any, expected: type) -> Any:
    """Convert a JSON value to a config field's type, or raise ValueError.

    The config file is user-editable, so be strict: ``bool("false")`` is True and
    ``int(True)`` is 1, which would silently turn typos into surprising settings.
    """
    if expected is bool:
        if isinstance(value, bool):
            return value
        if isinstance(value, str) and value.strip().lower() in ("true", "false"):
            return value.strip().lower() == "true"
        raise ValueError(f"expected a boolean, got {value!r}")
    if isinstance(value, bool):
        raise ValueError(f"expected {expected.__name__}, got a boolean")
    if expected is int:
        if isinstance(value, float) and not value.is_integer():
            raise ValueError(f"expected an integer, got {value!r}")
        return int(value)
    return expected(value)


@dataclass
class AppConfig:
    # UDP listener (Forza "Data Out" target)
    udp_host: str = "0.0.0.0"
    udp_port: int = 5300
    udp_autostart: bool = False
    packet_format: str = "auto"

    # HTTP + WebSocket server
    http_host: str = "0.0.0.0"
    http_port: int = 8080
    ws_path: str = "/ws"
    ws_max_rate_hz: float = 60.0
    web_root: str = ""  # empty -> default (web/dist)

    log_level: str = "INFO"

    # Car database (SQLite) and the weekly car list download
    database_path: str = ""  # empty -> default (user data dir / data.db)
    car_list_auto_update: bool = True
    car_list_url: str = DEFAULT_CAR_LIST_URL

    # ------------------------------------------------------------------ helpers
    def resolved_web_root(self) -> Path:
        return Path(self.web_root).expanduser() if self.web_root else default_web_root()

    def resolved_database_path(self) -> Path:
        return Path(self.database_path).expanduser() if self.database_path else default_database_path()

    def validate(self) -> None:
        for name in ("udp_port", "http_port"):
            value = getattr(self, name)
            if not isinstance(value, int) or not 1 <= value <= 65535:
                raise ValueError(f"{name} must be an integer between 1 and 65535 (got {value!r})")
        if self.udp_port == self.http_port and self.udp_host == self.http_host:
            # Different protocols, so technically allowed - just make it explicit in logs.
            log.debug("UDP and HTTP share port %s (different protocols)", self.udp_port)
        if self.packet_format not in PACKET_FORMATS:
            raise ValueError(f"packet_format must be one of {PACKET_FORMATS}")
        if not self.ws_path.startswith("/"):
            raise ValueError("ws_path must start with '/'")
        if not 1 <= float(self.ws_max_rate_hz) <= 240:
            raise ValueError("ws_max_rate_hz must be between 1 and 240")
        if not self.car_list_url.startswith("https://"):
            raise ValueError("car_list_url must be an https:// URL")

    # ---------------------------------------------------------------- load/save
    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "AppConfig":
        known = {f.name: f for f in fields(cls)}
        kwargs: dict[str, Any] = {}
        defaults = cls()
        for key, value in data.items():
            if key not in known:
                log.warning("Ignoring unknown config key %r", key)
                continue
            try:
                kwargs[key] = _coerce(value, type(getattr(defaults, key)))
            except (TypeError, ValueError):
                log.warning("Invalid value for %r: %r - using default", key, value)
        cfg = cls(**kwargs)
        try:
            cfg.validate()
        except ValueError as exc:
            log.warning("Invalid configuration (%s) - falling back to defaults", exc)
            return cls()
        return cfg

    @classmethod
    def load(cls, path: Path | None = None) -> "AppConfig":
        path = path or default_config_path()
        if not path.exists():
            return cls()
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            if not isinstance(data, dict):
                raise ValueError("config root must be an object")
        except (OSError, ValueError) as exc:
            log.warning("Could not read config %s (%s) - using defaults", path, exc)
            return cls()
        return cls.from_dict(data)

    def save(self, path: Path | None = None) -> None:
        path = path or default_config_path()
        path.parent.mkdir(parents=True, exist_ok=True)
        # Atomic write so a crash never leaves a half-written config behind.
        fd, tmp = tempfile.mkstemp(dir=path.parent, prefix=".config-", suffix=".json")
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                json.dump(asdict(self), fh, indent=2)
            os.replace(tmp, path)
        except BaseException:
            Path(tmp).unlink(missing_ok=True)
            raise
