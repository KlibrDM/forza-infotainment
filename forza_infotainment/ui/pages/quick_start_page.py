"""'Quick Start' section: the two things to do (start the listener, open the dashboard) side by side.

Light on detail on purpose: each card links to the full page (Game Setup, Web Server).
"""

from __future__ import annotations

from PySide6.QtCore import Qt, QUrl, Signal
from PySide6.QtGui import QDesktopServices, QResizeEvent
from PySide6.QtWidgets import QBoxLayout, QCheckBox, QFrame, QGridLayout, QHBoxLayout, QLabel, QVBoxLayout

from forza_infotainment.backend import Snapshot
from forza_infotainment.ui.theme import C
from forza_infotainment.ui.widgets import CopyField, Page, StatusPill, button, hline, label

# Below this page width the two cards stack instead of sitting side by side.
SIDE_BY_SIDE_MIN_WIDTH = 760


def _link(text: str, target: str) -> QLabel:
    """In-app link: emits ``linkActivated(target)`` instead of opening a browser."""
    lbl = QLabel(f'<a href="{target}" style="color:{C.ACCENT}; text-decoration:none;">{text}&nbsp;&rarr;</a>')
    lbl.setObjectName("QuickLink")
    lbl.setTextFormat(Qt.TextFormat.RichText)
    # Break onto more lines in narrow windows instead of forcing the card wider (&nbsp; keeps the arrow attached).
    lbl.setWordWrap(True)
    lbl.setTextInteractionFlags(Qt.TextInteractionFlag.LinksAccessibleByMouse)
    lbl.setOpenExternalLinks(False)
    lbl.setCursor(Qt.CursorShape.PointingHandCursor)
    return lbl


def _numbered_card(number: int, title: str, subtitle: str) -> tuple[QFrame, QVBoxLayout]:
    """A Card-styled frame whose header carries a step number badge."""
    card = QFrame()
    card.setObjectName("Card")
    body = QVBoxLayout(card)
    body.setContentsMargins(22, 18, 22, 20)
    body.setSpacing(12)
    row = QHBoxLayout()
    row.setSpacing(12)
    badge = QLabel(str(number))
    badge.setAlignment(Qt.AlignmentFlag.AlignCenter)
    badge.setFixedSize(34, 34)
    badge.setStyleSheet(
        f"background:{C.ACCENT}; color:white; font-size:12pt; font-weight:800; border-radius:17px;"
    )
    row.addWidget(badge, 0, Qt.AlignmentFlag.AlignTop)
    col = QVBoxLayout()
    col.setSpacing(2)
    col.addWidget(label(title, "CardTitle"))
    col.addWidget(label(subtitle, "CardSubtitle", wrap=True))
    row.addLayout(col, 1)
    body.addLayout(row)
    body.addSpacing(2)
    return card, body


class QuickStartPage(Page):
    start_requested = Signal(int)  # UDP port
    stop_requested = Signal()
    autostart_changed = Signal(bool)
    navigate_requested = Signal(str)  # "game" or "server"

    def __init__(self, udp_port: int, http_port: int, autostart: bool) -> None:
        super().__init__(
            "Quick Start",
            "Two steps to get the infotainment screen running. Open the other pages for all the details.",
        )
        self._udp_port = udp_port
        self._http_port = http_port
        self._ips: list[str] = []
        self._running = False
        self._busy = False

        self.columns = QBoxLayout(QBoxLayout.Direction.LeftToRight)
        self.columns.setSpacing(18)
        self.columns.addWidget(self._build_listener(autostart), 1)
        self.columns.addWidget(self._build_dashboard(), 1)
        self.content.addLayout(self.columns)
        self.content.addWidget(self._build_summary())
        self.finish()
        self._render_addresses()

    # ----------------------------------------------------------------- layout
    def _build_listener(self, autostart: bool) -> QFrame:
        card, body = _numbered_card(1, "Receive telemetry", "Listen for Forza Horizon 6's Data Out stream.")

        self.udp_pill = StatusPill("Listener stopped", C.MUTED)
        body.addWidget(self.udp_pill, 0, Qt.AlignmentFlag.AlignLeft)

        body.addWidget(label("IN THE GAME", "TileLabel"))
        grid = QGridLayout()
        grid.setHorizontalSpacing(14)
        grid.setVerticalSpacing(8)
        grid.setColumnStretch(1, 1)
        grid.addWidget(label("Data Out", "Muted"), 0, 0)
        grid.addWidget(label("<b>On</b>"), 0, 1)
        grid.addWidget(label("IP address", "Muted"), 1, 0)
        self.game_ip = CopyField(value="127.0.0.1")
        grid.addWidget(self.game_ip, 1, 1)
        grid.addWidget(label("Port", "Muted"), 2, 0)
        self.game_port = CopyField(value=str(self._udp_port))
        grid.addWidget(self.game_port, 2, 1)
        body.addLayout(grid)
        self.ip_hint = label("", "Hint", wrap=True)
        body.addWidget(self.ip_hint)

        body.addStretch(1)
        body.addWidget(hline())
        self.toggle_btn = button("Start listener", "Primary", self._on_toggle)
        self.toggle_btn.setMinimumHeight(44)
        body.addWidget(self.toggle_btn)
        self.autostart = QCheckBox("Start automatically when the app opens")
        self.autostart.setChecked(autostart)
        self.autostart.toggled.connect(self.autostart_changed.emit)
        body.addWidget(self.autostart)

        self.error_lbl = label("", wrap=True)
        self.error_lbl.setStyleSheet(f"color:{C.ERR};")
        self.error_lbl.hide()
        body.addWidget(self.error_lbl)

        link = _link("Looking for more settings? Open Game Setup", "game")
        link.linkActivated.connect(self.navigate_requested.emit)
        body.addWidget(link)
        return card

    def _build_dashboard(self) -> QFrame:
        card, body = _numbered_card(2, "Open the dashboard", "The infotainment screen is served from this PC.")

        self.web_pill = StatusPill("Web server starting...", C.WARN)
        body.addWidget(self.web_pill, 0, Qt.AlignmentFlag.AlignLeft)

        body.addWidget(label("ON A PHONE OR TABLET", "TileLabel"))
        self.network_field = CopyField(value="")
        body.addWidget(self.network_field)
        body.addWidget(
            label(
                "Join the <b>same Wi-Fi</b> as this PC and type this address into the browser. "
                "Landscape works best.",
                "Hint",
                wrap=True,
            )
        )

        body.addWidget(label("ON THIS PC", "TileLabel"))
        self.local_field = CopyField(value="")
        body.addWidget(self.local_field)

        body.addStretch(1)
        body.addWidget(hline())
        self.open_btn = button("Open dashboard in browser", "Primary", self._open_local)
        self.open_btn.setMinimumHeight(44)
        body.addWidget(self.open_btn)
        self.clients_lbl = label("No dashboards connected yet.", "Hint")
        body.addWidget(self.clients_lbl)

        link = _link("Port, addresses and troubleshooting. Open Web Server", "server")
        link.linkActivated.connect(self.navigate_requested.emit)
        body.addWidget(link)
        return card

    def _build_summary(self) -> QFrame:
        self.summary = QFrame()
        self.summary.setObjectName("QuickSummary")
        self._summary_color = ""
        lay = QHBoxLayout(self.summary)
        lay.setContentsMargins(16, 12, 16, 12)
        self.summary_lbl = label("", wrap=True)
        self.summary_lbl.setTextFormat(Qt.TextFormat.RichText)
        lay.addWidget(self.summary_lbl, 1)
        return self.summary

    def resizeEvent(self, event: QResizeEvent) -> None:
        super().resizeEvent(event)
        wide = event.size().width() >= SIDE_BY_SIDE_MIN_WIDTH
        direction = QBoxLayout.Direction.LeftToRight if wide else QBoxLayout.Direction.TopToBottom
        if self.columns.direction() != direction:
            self.columns.setDirection(direction)

    # ---------------------------------------------------------------- actions
    def _on_toggle(self) -> None:
        if self._busy:
            return
        if self._running:
            self.stop_requested.emit()
        else:
            self.start_requested.emit(self._udp_port)

    def _open_local(self) -> None:
        QDesktopServices.openUrl(QUrl(f"http://localhost:{self._http_port}/"))

    def set_busy(self, busy: bool) -> None:
        self._busy = busy
        self.toggle_btn.setEnabled(not busy)

    def show_error(self, message: str) -> None:
        self.error_lbl.setText(message)
        self.error_lbl.setVisible(bool(message))

    def set_autostart(self, enabled: bool) -> None:
        """Mirror the setting when it changes elsewhere (no signal emitted)."""
        self.autostart.blockSignals(True)
        self.autostart.setChecked(enabled)
        self.autostart.blockSignals(False)

    def set_udp_port(self, port: int) -> None:
        """Port the listener will use on its next start (chosen on the Game Setup page)."""
        self._udp_port = port
        if not self._running:
            self.game_port.set(str(port))

    # ---------------------------------------------------------------- updates
    def update_network(self, ips: list[str]) -> None:
        self._ips = ips
        self._render_addresses()

    def _render_addresses(self) -> None:
        primary = self._ips[0] if self._ips else ""
        if primary:
            self.ip_hint.setText(
                f"Use 127.0.0.1 when the game runs on this PC, or <b>{primary}</b> from an Xbox or another PC."
            )
            self.network_field.set(f"http://{primary}:{self._http_port}/")
        else:
            self.ip_hint.setText("No network adapter detected: only a game on this PC (127.0.0.1) can connect.")
            self.network_field.set("No network address found")
        self.network_field.copy_btn.setEnabled(bool(primary))
        self.local_field.set(f"http://localhost:{self._http_port}/")

    def update_snapshot(self, s: Snapshot) -> None:
        if s.udp_running != self._running:
            self._running = s.udp_running
            self.toggle_btn.setText("Stop listener" if s.udp_running else "Start listener")
            self.toggle_btn.setObjectName("Danger" if s.udp_running else "Primary")
            self.toggle_btn.style().unpolish(self.toggle_btn)
            self.toggle_btn.style().polish(self.toggle_btn)
        self.game_port.set(str(s.udp_port if s.udp_running else self._udp_port))

        if not s.udp_running:
            self.udp_pill.set("Listener stopped", C.MUTED)
        elif s.udp_receiving:
            self.udp_pill.set(f"Receiving  {s.udp_pps:.0f} packets/s", C.OK)
        else:
            self.udp_pill.set(f"Listening on :{s.udp_port}, waiting for the game", C.WARN)

        if s.http_port != self._http_port:
            self._http_port = s.http_port
            self._render_addresses()
        if s.http_running:
            self.web_pill.set(f"Online on port {s.http_port}", C.OK)
        else:
            self.web_pill.set("Web server offline", C.ERR)
        self.open_btn.setEnabled(s.http_running)
        self.network_field.setEnabled(s.http_running)
        n = s.ws_clients
        clients = (
            f'<span style="color:{C.OK}">●</span>&nbsp; {n} dashboard{"s" if n != 1 else ""} connected'
            if n
            else "No dashboards connected yet."
        )
        if self.clients_lbl.text() != clients:
            self.clients_lbl.setText(clients)
        self._render_summary(s)

    def _render_summary(self, s: Snapshot) -> None:
        if not s.http_running:
            color, text = C.ERR, "The web server is offline. Check the <b>Web Server</b> page."
        elif not s.udp_running:
            color, text = C.MUTED, "Start the listener, then open the dashboard."
        elif not s.udp_receiving:
            color, text = C.WARN, "Listening. Turn on <b>Data Out</b> in Forza Horizon 6 and get on the road."
        elif not s.ws_clients:
            color, text = C.INFO, "Telemetry is flowing. Open the dashboard to see it."
        else:
            color, text = C.OK, "<b>All set.</b> Telemetry is flowing to the dashboard. Enjoy the drive."
        if self.summary_lbl.text() != text:
            self.summary_lbl.setText(text)
        if self._summary_color != color:
            self._summary_color = color
            self.summary.setStyleSheet(
                f"QFrame#QuickSummary {{ background:{C.SURFACE_2}; border-radius:10px;"
                f" border-left:3px solid {color}; }}"
            )
