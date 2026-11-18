"""'Web Server' section: addresses, port, clients and an 'Open dashboard' button."""

from __future__ import annotations

from PySide6.QtCore import QUrl, Signal
from PySide6.QtGui import QDesktopServices
from PySide6.QtWidgets import QGridLayout, QHBoxLayout, QSpinBox, QVBoxLayout

from forza_infotainment.backend import Snapshot
from forza_infotainment.ui.theme import C
from forza_infotainment.ui.widgets import Callout, Card, CopyField, Page, StatusPill, Tile, button, hline, label


class ServerPage(Page):
    restart_requested = Signal(int)  # HTTP port

    def __init__(self, http_port: int) -> None:
        super().__init__(
            "Web Server",
            "The dashboard web app is served from this PC. Open it here, or on any phone, tablet or PC on the same network.",
        )
        self._port = http_port
        self._ips: list[str] = []
        self._ws_path = "/ws"
        self._build_status(http_port)
        self._build_addresses()
        self._build_build_info()
        self.finish()

    # ----------------------------------------------------------------- layout
    def _build_status(self, http_port: int) -> None:
        card = Card("Server")
        row = QHBoxLayout()
        row.setSpacing(12)
        self.status_pill = StatusPill("Starting...", C.WARN)
        row.addWidget(self.status_pill)
        row.addStretch(1)
        self.open_btn = button("Open dashboard in browser", "Primary", self._open_local)
        row.addWidget(self.open_btn)
        card.body.addLayout(row)

        grid = QGridLayout()
        grid.setSpacing(10)
        self.t_port = Tile("HTTP port", str(http_port))
        self.t_clients = Tile("Connected dashboards", "0")
        self.t_bind = Tile("Bound to", "-")
        grid.addWidget(self.t_port, 0, 0)
        grid.addWidget(self.t_clients, 0, 1)
        grid.addWidget(self.t_bind, 0, 2)
        card.body.addLayout(grid)

        card.body.addWidget(hline())
        port_row = QHBoxLayout()
        port_row.setSpacing(10)
        port_row.addWidget(label("Change port", "Muted"))
        self.port_spin = QSpinBox()
        self.port_spin.setRange(1024, 65535)
        self.port_spin.setValue(http_port)
        port_row.addWidget(self.port_spin)
        self.apply_btn = button("Apply && restart server", None, self._on_apply)
        port_row.addWidget(self.apply_btn)
        port_row.addStretch(1)
        card.body.addLayout(port_row)

        self.error_lbl = label("", wrap=True)
        self.error_lbl.setStyleSheet(f"color:{C.ERR};")
        self.error_lbl.hide()
        card.body.addWidget(self.error_lbl)
        self.content.addWidget(card)

    def _build_addresses(self) -> None:
        card = Card(
            "Addresses",
            "Local works on this PC only. Use a Network address from other devices on the same Wi-Fi/LAN.",
        )
        self.local_field = CopyField("Local", "", openable=True)
        card.body.addWidget(self.local_field)

        self.network_box = QVBoxLayout()
        self.network_box.setSpacing(8)
        card.body.addLayout(self.network_box)

        card.body.addWidget(hline())
        self.ws_field = CopyField("WebSocket", "")
        card.body.addWidget(self.ws_field)
        card.body.addWidget(
            label(
                "The web app connects to the WebSocket on the same host and port, path "
                "<code>/ws</code>. Telemetry is pushed as JSON messages.",
                "Hint",
                wrap=True,
            )
        )
        card.body.addWidget(
            Callout(
                "<b>Can't open it from your phone?</b> Allow the app through Windows Defender Firewall "
                "for <i>Private</i> networks and make sure both devices are on the same network.",
                warn=True,
            )
        )
        self.content.addWidget(card)

    def _build_build_info(self) -> None:
        card = Card("Web app files")
        self.root_field = CopyField("Serving from", "")
        card.body.addWidget(self.root_field)
        self.build_lbl = label("", wrap=True)
        card.body.addWidget(self.build_lbl)
        self.content.addWidget(card)

    # ---------------------------------------------------------------- actions
    def _open_local(self) -> None:
        QDesktopServices.openUrl(QUrl(f"http://localhost:{self._port}/"))

    def _on_apply(self) -> None:
        self.apply_btn.setEnabled(False)
        self.restart_requested.emit(self.port_spin.value())

    def set_busy(self, busy: bool) -> None:
        self.apply_btn.setEnabled(not busy)

    def show_error(self, message: str) -> None:
        self.error_lbl.setText(message)
        self.error_lbl.setVisible(bool(message))

    # ---------------------------------------------------------------- updates
    def update_network(self, ips: list[str]) -> None:
        self._ips = ips
        self._render_network()

    def _render_network(self) -> None:
        while self.network_box.count():
            item = self.network_box.takeAt(0)
            if item.widget():
                item.widget().deleteLater()
        if not self._ips:
            self.network_box.addWidget(label("No network adapter detected.", "Muted"))
        for i, ip in enumerate(self._ips):
            caption = "Network" if i == 0 else ""
            field = CopyField(caption or " ", f"http://{ip}:{self._port}/", openable=True)
            self.network_box.addWidget(field)
        host = self._ips[0] if self._ips else "localhost"
        self.ws_field.set(f"ws://{host}:{self._port}{self._ws_path}")
        self.local_field.set(f"http://localhost:{self._port}/")

    def update_snapshot(self, s: Snapshot) -> None:
        if s.http_port != self._port or s.ws_path != self._ws_path:
            self._port, self._ws_path = s.http_port, s.ws_path
            self._render_network()
        if s.http_running:
            self.status_pill.set(f"Online - port {s.http_port}", C.OK)
        else:
            self.status_pill.set("Offline", C.ERR)
        self.open_btn.setEnabled(s.http_running)
        self.t_port.set(str(s.http_port))
        self.t_clients.set(str(s.ws_clients), C.OK if s.ws_clients else None)
        self.t_bind.set("All interfaces" if s.http_host == "localhost" else s.http_host)
        self.root_field.set(s.web_root)
        if s.web_build_found:
            self.build_lbl.setText(f'<span style="color:{C.OK}">●</span>&nbsp; Web app build found.')
        else:
            self.build_lbl.setText(
                f'<span style="color:{C.WARN}">●</span>&nbsp; No build found - a placeholder page is served. '
                "Run <code>npm install</code> and <code>npm run build</code> in the <code>web</code> folder."
            )
        if not s.http_running and s.http_error:
            self.show_error(s.http_error)

