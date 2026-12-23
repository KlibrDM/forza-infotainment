"""Main window: sidebar navigation + pages, wired to the backend."""

from __future__ import annotations

import logging
from concurrent.futures import Future
from pathlib import Path
from typing import Any

from PySide6.QtCore import QObject, Qt, QThreadPool, QTimer, Signal
from PySide6.QtGui import QCloseEvent
from PySide6.QtWidgets import (
    QButtonGroup,
    QFrame,
    QHBoxLayout,
    QMainWindow,
    QStackedWidget,
    QVBoxLayout,
    QWidget,
)

from forza_infotainment import APP_NAME, __version__
from forza_infotainment.backend import Backend
from forza_infotainment.config import AppConfig
from forza_infotainment.netinfo import lan_ips
from forza_infotainment.storage import RefreshResult
from forza_infotainment.ui.pages import GamePage, LogsPage, QtLogHandler, QuickStartPage, ServerPage
from forza_infotainment.ui.theme import C
from forza_infotainment.ui.widgets import StatusPill, button, label

log = logging.getLogger(__name__)

REFRESH_MS = 250
NETWORK_REFRESH_MS = 10_000


class _Bridge(QObject):
    """Delivers results from the backend thread to the UI thread."""

    op_done = Signal(str, object)  # operation name, exception or None
    network = Signal(list)
    car_list_done = Signal(object)  # RefreshResult


class MainWindow(QMainWindow):
    def __init__(self, backend: Backend, config: AppConfig, config_path: Path, log_handler: QtLogHandler) -> None:
        super().__init__()
        self.backend = backend
        self.config = config
        self.config_path = config_path
        self._bridge = _Bridge()
        self._bridge.op_done.connect(self._on_op_done)
        self._bridge.network.connect(self._on_network)
        self._bridge.car_list_done.connect(self._on_car_list_done)

        self.setWindowTitle(f"{APP_NAME}")
        self.resize(1120, 780)
        self.setMinimumSize(900, 600)

        root = QWidget()
        root.setObjectName("Root")
        lay = QHBoxLayout(root)
        lay.setContentsMargins(0, 0, 0, 0)
        lay.setSpacing(0)
        self.setCentralWidget(root)

        self.quick_page = QuickStartPage(config.udp_port, config.http_port, config.udp_autostart)
        self.game_page = GamePage(config.udp_port, config.udp_autostart, config.car_list_auto_update)
        self.server_page = ServerPage(config.http_port)
        self.logs_page = LogsPage(log_handler)

        self.stack = QStackedWidget()
        lay.addWidget(self._build_sidebar())
        lay.addWidget(self.stack, 1)
        for page in (self.quick_page, self.game_page, self.server_page, self.logs_page):
            self.stack.addWidget(page)

        self.game_page.start_requested.connect(self._start_udp)
        self.game_page.stop_requested.connect(self._stop_udp)
        self.game_page.autostart_changed.connect(self._set_autostart)
        self.game_page.car_list_refresh_requested.connect(self._refresh_car_list)
        self.game_page.car_list_auto_update_changed.connect(self._set_car_list_auto_update)
        self.server_page.restart_requested.connect(self._restart_web)
        self.quick_page.start_requested.connect(self._start_udp)
        self.quick_page.stop_requested.connect(self._stop_udp)
        self.quick_page.autostart_changed.connect(self._set_autostart)
        self.quick_page.navigate_requested.connect(self._navigate)
        self.game_page.port_spin.valueChanged.connect(self.quick_page.set_udp_port)

        self._timer = QTimer(self)
        self._timer.timeout.connect(self._refresh)
        self._timer.start(REFRESH_MS)
        self._net_timer = QTimer(self)
        self._net_timer.timeout.connect(self._refresh_network)
        self._net_timer.start(NETWORK_REFRESH_MS)
        self._refresh_network()
        self._refresh()

    # ---------------------------------------------------------------- sidebar
    def _build_sidebar(self) -> QFrame:
        side = QFrame()
        side.setObjectName("Sidebar")
        side.setFixedWidth(236)
        lay = QVBoxLayout(side)
        lay.setContentsMargins(16, 22, 16, 18)
        lay.setSpacing(6)
        lay.addWidget(label(APP_NAME, "Brand"))
        lay.addWidget(label("Forza Horizon 6 telemetry", "BrandSub"))
        lay.addSpacing(22)

        self._nav = QButtonGroup(self)
        self._nav.setExclusive(True)
        for idx, text in enumerate(("Quick Start", "Game Setup", "Web Server", "Logs")):
            btn = button(text, "NavButton")
            btn.setCheckable(True)
            btn.setChecked(idx == 0)
            self._nav.addButton(btn, idx)
            lay.addWidget(btn)
        self._nav.idClicked.connect(self.stack.setCurrentIndex)

        lay.addStretch(1)
        lay.addWidget(label("STATUS", "TileLabel"))
        self.udp_pill = StatusPill("Listener stopped", C.MUTED)
        self.web_pill = StatusPill("Web server", C.WARN)
        lay.addWidget(self.udp_pill)
        lay.addWidget(self.web_pill)
        lay.addSpacing(8)
        lay.addWidget(label(f"v{__version__}", "Hint"), 0, Qt.AlignmentFlag.AlignLeft)
        return side

    def _navigate(self, target: str) -> None:
        """Switch page from an in-page link ("game" or "server")."""
        page = {"game": self.game_page, "server": self.server_page}.get(target)
        if page is None:
            return
        index = self.stack.indexOf(page)
        self._nav.button(index).setChecked(True)
        self.stack.setCurrentIndex(index)

    # ------------------------------------------------------------- operations
    def _track(self, name: str, fut: Future[Any]) -> None:
        fut.add_done_callback(lambda f: self._bridge.op_done.emit(name, f.exception()))

    def _start_udp(self, port: int) -> None:
        self.game_page.show_error("")
        self.quick_page.show_error("")
        self.game_page.set_busy(True)
        self.quick_page.set_busy(True)
        self.config.udp_port = port
        self._save_config()
        self._track("udp_start", self.backend.start_udp(port))

    def _stop_udp(self) -> None:
        self.game_page.set_busy(True)
        self.quick_page.set_busy(True)
        self._track("udp_stop", self.backend.stop_udp())

    def _restart_web(self, port: int) -> None:
        self.server_page.show_error("")
        self._previous_http_port = self.config.http_port
        self._track("web_restart", self.backend.start_web(port))

    def _set_autostart(self, enabled: bool) -> None:
        self.config.udp_autostart = enabled
        self._save_config()
        # Both Quick Start and Game Setup show this checkbox: keep them in step without re-emitting.
        self.quick_page.set_autostart(enabled)
        self.game_page.autostart.blockSignals(True)
        self.game_page.autostart.setChecked(enabled)
        self.game_page.autostart.blockSignals(False)

    def _refresh_car_list(self) -> None:
        self.game_page.show_car_list_result("Checking for a newer car list...", ok=True)
        fut = self.backend.refresh_car_list()
        fut.add_done_callback(lambda f: self._bridge.car_list_done.emit(f.exception() or f.result()))
        self._refresh()

    def _on_car_list_done(self, result: object) -> None:
        if isinstance(result, RefreshResult):
            ok = result.status != "failed"
            text = result.message if ok else f"Update failed: {result.message}. The current list is kept."
        else:
            ok, text = False, f"Update failed: {result}"
        self.game_page.show_car_list_result(text, ok)
        self._refresh()

    def _set_car_list_auto_update(self, enabled: bool) -> None:
        self.config.car_list_auto_update = enabled
        self._save_config()

    def _on_op_done(self, name: str, error: object) -> None:
        if name.startswith("udp"):
            self.game_page.set_busy(False)
            self.quick_page.set_busy(False)
            if error is not None:
                self._show_udp_error(error)
        elif name == "web_restart":
            self.server_page.set_busy(False)
            if error is not None:
                failed = self.config.http_port
                previous = getattr(self, "_previous_http_port", failed)
                message = f"Could not start the web server on port {failed}: {error}."
                if previous != failed:
                    message += f" Restored port {previous}."
                    self._track("web_rollback", self.backend.start_web(previous))
                self.server_page.show_error(message)
            else:
                self._save_config()
        elif name == "web_rollback" and error is not None:
            self.server_page.show_error(f"Web server is offline: {error}. Pick another port.")
        self._refresh()

    def _show_udp_error(self, error: object) -> None:
        message = f"Could not start the listener: {error}. Is another app using this port?"
        self.game_page.show_error(message)
        self.quick_page.show_error(message)

    def show_startup_errors(self) -> None:
        """Show why the listener didn't auto-start. Call once, after ``backend.start()``."""
        snap = self.backend.snapshot()
        if self.config.udp_autostart and not snap.udp_running and snap.udp_error:
            self._show_udp_error(snap.udp_error)

    def _save_config(self) -> None:
        try:
            self.config.save(self.config_path)
        except OSError as exc:
            log.warning("Could not save settings: %s", exc)

    # ----------------------------------------------------------------- refresh
    def _refresh(self) -> None:
        snap = self.backend.snapshot()
        self.quick_page.update_snapshot(snap)
        self.game_page.update_snapshot(snap)
        self.server_page.update_snapshot(snap)
        if not snap.udp_running:
            self.udp_pill.set("Listener stopped", C.MUTED)
        elif snap.udp_receiving:
            self.udp_pill.set(f"Receiving  {snap.udp_pps:.0f}/s", C.OK)
        else:
            self.udp_pill.set("Waiting for game", C.WARN)
        if snap.http_running:
            clients = f" - {snap.ws_clients} client{'s' if snap.ws_clients != 1 else ''}"
            self.web_pill.set(f"Web :{snap.http_port}{clients}", C.OK)
        else:
            self.web_pill.set("Web server offline", C.ERR)

    def _refresh_network(self) -> None:
        # Address discovery can block briefly (DNS) - keep it off the UI thread.
        QThreadPool.globalInstance().start(lambda: self._bridge.network.emit(lan_ips()))

    def _on_network(self, ips: list[str]) -> None:
        self.quick_page.update_network(ips)
        self.game_page.update_network(ips)
        self.server_page.update_network(ips)

    # ---------------------------------------------------------------- closing
    def closeEvent(self, event: QCloseEvent) -> None:
        self._timer.stop()
        self._net_timer.stop()
        self._save_config()
        self.backend.shutdown()
        event.accept()
