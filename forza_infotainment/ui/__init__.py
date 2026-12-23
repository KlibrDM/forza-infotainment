"""Qt desktop front end."""

from __future__ import annotations

import logging
import sys
from pathlib import Path

from forza_infotainment.config import AppConfig

log = logging.getLogger(__name__)


def run_gui(config: AppConfig, config_path: Path) -> int:
    from PySide6.QtWidgets import QApplication

    from forza_infotainment import APP_ID, APP_NAME
    from forza_infotainment.backend import Backend
    from forza_infotainment.ui.main_window import MainWindow
    from forza_infotainment.ui.pages import QtLogHandler
    from forza_infotainment.ui.theme import STYLESHEET, app_icon, base_font

    if sys.platform == "win32":
        # Own taskbar group + icon instead of the generic Python one.
        try:
            import ctypes

            ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID(APP_ID)
        except (AttributeError, OSError):
            pass

    app = QApplication.instance() or QApplication(sys.argv)
    app.setApplicationName(APP_NAME)
    app.setOrganizationName(APP_ID)
    app.setStyle("Fusion")
    app.setFont(base_font())
    app.setStyleSheet(STYLESHEET)
    app.setWindowIcon(app_icon())

    log_handler = QtLogHandler()
    logging.getLogger().addHandler(log_handler)

    radio = _radio_player()
    backend = Backend(config, radio=radio)
    window = MainWindow(backend, config, config_path, log_handler)
    backend.start()  # after the window exists so startup logs appear in the Logs page
    window.show_startup_errors()
    window.show()
    try:
        return app.exec()
    finally:
        logging.getLogger().removeHandler(log_handler)
        backend.shutdown()
        if radio is not None:
            radio.shutdown()


def _radio_player():  # -> QtRadioPlayer | None
    """The host radio player, or ``None`` (radio on the host unavailable) if Qt Multimedia is missing."""
    try:
        from forza_infotainment.ui.radio_player import QtRadioPlayer

        return QtRadioPlayer()
    except ImportError:
        log.warning("Qt Multimedia is not installed: the radio can't play on this PC (pip install PySide6-Addons)")
        return None
