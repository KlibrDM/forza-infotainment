"""Filesystem locations used by the app (works from source and from a PyInstaller bundle)."""

from __future__ import annotations

import os
import sys
from pathlib import Path

from forza_infotainment import APP_ID


def is_frozen() -> bool:
    return bool(getattr(sys, "frozen", False))


def project_root() -> Path:
    """Root that contains the ``web`` folder.

    From source this is the repository root; in a PyInstaller bundle it is the
    extraction directory (``sys._MEIPASS``).
    """
    if is_frozen():
        return Path(getattr(sys, "_MEIPASS", Path(sys.executable).parent))
    return Path(__file__).resolve().parent.parent


def default_web_root() -> Path:
    """Directory with the built React app (``web/dist`` produced by ``npm run build``)."""
    root = project_root()
    if is_frozen():
        return root / "web"
    return root / "web" / "dist"


def user_data_dir() -> Path:
    """Per-user writable directory for config and logs."""
    if sys.platform == "win32":
        base = Path(os.environ.get("APPDATA") or Path.home() / "AppData" / "Roaming")
    elif sys.platform == "darwin":
        base = Path.home() / "Library" / "Application Support"
    else:
        base = Path(os.environ.get("XDG_CONFIG_HOME") or Path.home() / ".config")
    return base / APP_ID


def default_config_path() -> Path:
    return user_data_dir() / "config.json"


def default_database_path() -> Path:
    return user_data_dir() / "data.db"


def log_dir() -> Path:
    return user_data_dir() / "logs"
