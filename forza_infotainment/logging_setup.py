"""Logging configuration: console + rotating file in the user data directory."""

from __future__ import annotations

import logging
import logging.handlers
import sys

from forza_infotainment.paths import log_dir

FORMAT = "%(asctime)s %(levelname)-7s %(name)s: %(message)s"


def configure_logging(level: str = "INFO") -> None:
    root = logging.getLogger()
    root.setLevel(getattr(logging, level.upper(), logging.INFO))
    for handler in list(root.handlers):
        root.removeHandler(handler)

    formatter = logging.Formatter(FORMAT, datefmt="%H:%M:%S")

    if sys.stderr is not None:  # pythonw / windowed builds have no stderr
        console = logging.StreamHandler()
        console.setFormatter(formatter)
        root.addHandler(console)

    try:
        directory = log_dir()
        directory.mkdir(parents=True, exist_ok=True)
        file_handler = logging.handlers.RotatingFileHandler(
            directory / "app.log", maxBytes=1_000_000, backupCount=3, encoding="utf-8"
        )
        file_handler.setFormatter(logging.Formatter(FORMAT))
        root.addHandler(file_handler)
    except OSError as exc:  # read-only profile etc. - keep running without a file log
        logging.getLogger(__name__).warning("File logging disabled: %s", exc)

    logging.getLogger("aiohttp.access").setLevel(logging.WARNING)
