"""'Game Setup' section: Forza Horizon 6 Data Out instructions + UDP listener control."""

from __future__ import annotations

from PySide6.QtCore import Signal
from PySide6.QtWidgets import QCheckBox, QGridLayout, QHBoxLayout, QSpinBox, QWidget

from forza_infotainment.backend import Snapshot
from forza_infotainment.storage.service import iso_to_local
from forza_infotainment.ui.theme import C
from forza_infotainment.ui.widgets import Callout, Card, CopyField, Page, Step, StatusPill, Tile, button, label


class GamePage(Page):
    start_requested = Signal(int)  # UDP port
    stop_requested = Signal()
    autostart_changed = Signal(bool)
    car_list_refresh_requested = Signal()
    car_list_auto_update_changed = Signal(bool)

    def __init__(self, udp_port: int, autostart: bool, car_list_auto_update: bool = True) -> None:
        super().__init__(
            "Game Setup",
            "Point Forza Horizon 6's Data Out feature at this PC, then start the telemetry listener.",
        )
        self._running = False
        self._busy = False
        self._build_instructions(udp_port)
        self._build_listener(udp_port, autostart)
        self._build_preview()
        self._build_car_db(car_list_auto_update)
        self.finish()

    # ----------------------------------------------------------------- layout
    def _build_instructions(self, udp_port: int) -> None:
        card = Card("Forza Horizon 6 settings", "Do this once in the game. The values are saved by Forza.")
        card.body.addWidget(Step(1, "Launch <b>Forza Horizon 6</b> and open <b>Settings</b> from the pause menu."))
        card.body.addWidget(Step(2, "Go to <b>HUD and Gameplay</b> and scroll to the bottom to the <b>Data Out</b> options."))
        card.body.addWidget(Step(3, "Set <b>Data Out</b> to <b>On</b>."))

        self.ip_field = CopyField(value="127.0.0.1")
        self.ip_alt = label("", "Hint", wrap=True)
        ip_box = QWidget()
        ip_lay = QHBoxLayout(ip_box)
        ip_lay.setContentsMargins(0, 0, 0, 0)
        ip_lay.addWidget(self.ip_field, 1)
        card.body.addWidget(Step(4, "Set <b>Data Out IP Address</b> to:", ip_box))
        card.body.addWidget(self.ip_alt)

        self.port_field = CopyField(value=str(udp_port))
        card.body.addWidget(Step(5, "Set <b>Data Out IP Port</b> to:", self.port_field))
        card.body.addWidget(
            Step(6, "Start the listener below and get on the road. The status turns <b>green</b> once packets arrive.")
        )
        card.body.addWidget(
            Callout(
                "<b>Same PC, Microsoft Store / Game Pass version?</b> Windows blocks those apps from sending to "
                "this PC by default. Run the loopback exemption command from the README once (as admin), "
                "or run the game and this app on different devices. The Steam version needs no change."
            )
        )
        card.body.addWidget(
            Callout(
                "<b>Nothing arriving?</b> Allow this app (Python) through <b>Windows Defender Firewall</b> on "
                "<i>Private</i> networks, make sure your network is set to Private, and check that the port "
                "matches exactly.",
                warn=True,
            )
        )
        self.content.addWidget(card)

    def _build_listener(self, udp_port: int, autostart: bool) -> None:
        card = Card("Telemetry listener", "Receives the UDP Data Out stream and forwards it to the web app.")

        row = QHBoxLayout()
        row.setSpacing(12)
        row.addWidget(label("UDP port", "Muted"))
        self.port_spin = QSpinBox()
        self.port_spin.setRange(1024, 65535)
        self.port_spin.setValue(udp_port)
        self.port_spin.setToolTip("Must match 'Data Out IP Port' in the game")
        self.port_spin.valueChanged.connect(lambda v: self.port_field.set(str(v)))
        row.addWidget(self.port_spin)
        row.addSpacing(8)
        self.status_pill = StatusPill("Stopped", C.MUTED)
        row.addWidget(self.status_pill)
        row.addStretch(1)
        self.toggle_btn = button("Start listener", "Primary", self._on_toggle)
        self.toggle_btn.setMinimumWidth(160)
        row.addWidget(self.toggle_btn)
        card.body.addLayout(row)

        self.autostart = QCheckBox("Start the listener automatically when the app opens")
        self.autostart.setChecked(autostart)
        self.autostart.toggled.connect(self.autostart_changed.emit)
        card.body.addWidget(self.autostart)

        grid = QGridLayout()
        grid.setSpacing(10)
        self.t_rate = Tile("Packets / sec")
        self.t_total = Tile("Packets received")
        self.t_source = Tile("Source")
        self.t_format = Tile("Packet format")
        for i, t in enumerate((self.t_rate, self.t_total, self.t_source, self.t_format)):
            grid.addWidget(t, 0, i)
        card.body.addLayout(grid)

        self.error_lbl = label("", wrap=True)
        self.error_lbl.setStyleSheet(f"color:{C.ERR};")
        self.error_lbl.hide()
        card.body.addWidget(self.error_lbl)
        self.content.addWidget(card)

    def _build_preview(self) -> None:
        card = Card("Live preview", "Quick check that the data makes sense.")
        grid = QGridLayout()
        grid.setSpacing(10)
        self.p_speed = Tile("Speed (km/h)", big=True)
        self.p_rpm = Tile("RPM", big=True)
        self.p_gear = Tile("Gear", big=True)
        self.p_car = Tile("Class / PI", big=True)
        for i, t in enumerate((self.p_speed, self.p_rpm, self.p_gear, self.p_car)):
            grid.addWidget(t, 0, i)
        card.body.addLayout(grid)
        # Only shown while there is no data; hidden once packets arrive.
        self.p_state = label("Waiting for data...", "Hint")
        card.body.addWidget(self.p_state)
        self.content.addWidget(card)

    def _build_car_db(self, auto_update: bool) -> None:
        card = Card(
            "Car database",
            "Names for the car ordinals Forza sends, and your records per car (such as top speed), "
            "stored on this PC.",
        )
        grid = QGridLayout()
        grid.setSpacing(10)
        self.c_count = Tile("Cars known")
        self.c_source = Tile("Car list")
        self.c_updated = Tile("List last changed")
        self.c_checked = Tile("Last update check")
        for i, t in enumerate((self.c_count, self.c_source, self.c_updated, self.c_checked)):
            grid.addWidget(t, 0, i)
        card.body.addLayout(grid)

        row = QHBoxLayout()
        row.setSpacing(12)
        self.car_auto = QCheckBox("Check for new cars once a week (downloads the community car list from GitHub)")
        self.car_auto.setChecked(auto_update)
        self.car_auto.toggled.connect(self.car_list_auto_update_changed.emit)
        row.addWidget(self.car_auto, 1)
        self.car_check_btn = button("Check now", None, self.car_list_refresh_requested.emit)
        self.car_check_btn.setMinimumWidth(130)
        row.addWidget(self.car_check_btn)
        card.body.addLayout(row)

        # Result of "Check now" or a database error. Hidden while empty, so it adds no gap.
        self.car_msg = label("", "Hint", wrap=True)
        self.car_msg.hide()
        card.body.addWidget(self.car_msg)
        card.body.addWidget(
            label(
                "The car list is community-maintained (MIT licence, see the README) and not an official Forza "
                "source, so a few names may be missing or wrong until it is updated.",
                "Hint",
                wrap=True,
            )
        )
        self.content.addWidget(card)

    def show_car_list_result(self, text: str, ok: bool) -> None:
        self.car_msg.setText(text)
        self.car_msg.setStyleSheet("" if ok else f"color:{C.ERR};")
        self.car_msg.setVisible(bool(text))

    # ---------------------------------------------------------------- actions
    def _on_toggle(self) -> None:
        if self._busy:
            return
        self.set_busy(True)
        if self._running:
            self.stop_requested.emit()
        else:
            self.start_requested.emit(self.port_spin.value())

    def set_busy(self, busy: bool) -> None:
        self._busy = busy
        self.toggle_btn.setEnabled(not busy)

    def show_error(self, message: str) -> None:
        self.error_lbl.setText(message)
        self.error_lbl.setVisible(bool(message))

    # ---------------------------------------------------------------- updates
    def update_network(self, ips: list[str]) -> None:
        primary = ips[0] if ips else ""
        self.ip_field.set("127.0.0.1")
        if primary:
            others = ", ".join(ips[1:])
            extra = f" (other adapters: {others})" if others else ""
            self.ip_alt.setText(
                f"Use <b>127.0.0.1</b> when the game runs on this PC. From an Xbox or another PC use this "
                f"PC's network address <b>{primary}</b>{extra}."
            )
        else:
            self.ip_alt.setText("No network adapter detected - only 127.0.0.1 (same PC) will work.")

    def update_snapshot(self, s: Snapshot) -> None:
        if s.udp_running != self._running:
            self._running = s.udp_running
            self.toggle_btn.setText("Stop listener" if s.udp_running else "Start listener")
            self.toggle_btn.setObjectName("Danger" if s.udp_running else "Primary")
            self.toggle_btn.style().unpolish(self.toggle_btn)
            self.toggle_btn.style().polish(self.toggle_btn)
        self.port_spin.setEnabled(not s.udp_running)

        if not s.udp_running:
            self.status_pill.set("Stopped", C.MUTED)
        elif s.udp_receiving:
            self.status_pill.set(f"Receiving on :{s.udp_port}", C.OK)
        else:
            self.status_pill.set(f"Listening on :{s.udp_port} - waiting for game", C.WARN)

        self.t_rate.set(f"{s.udp_pps:.0f}", C.OK if s.udp_receiving else None)
        self.t_total.set(f"{s.udp_packets:,}")
        self.t_source.set(s.udp_last_sender.split(":")[0] if s.udp_last_sender else "-")
        self.t_format.set(f"{s.udp_last_format} ({s.udp_last_size} B)" if s.udp_last_format else "-")

        self._update_car_db(s)

        p = s.latest if s.udp_receiving else None
        if p is None:
            for t in (self.p_speed, self.p_rpm, self.p_gear, self.p_car):
                t.set("-")
            self.p_state.setText("Waiting for data..." if s.udp_running else "Listener is stopped.")
            self.p_state.show()
            return
        self.p_state.hide()
        d = p.get("derived", {})
        self.p_speed.set(f"{d.get('speedKmh', 0):.0f}")
        self.p_rpm.set(f"{p.get('currentEngineRpm', 0):,.0f}")
        self.p_gear.set(str(d.get("gear", "-")))
        self.p_car.set(f"{d.get('carClass', '-')} {p.get('carPerformanceIndex', '')}")

    def _update_car_db(self, s: Snapshot) -> None:
        self.car_check_btn.setEnabled(s.cars_available and not s.car_list_updating)
        self.car_check_btn.setText("Checking..." if s.car_list_updating else "Check now")
        if not s.cars_available:
            for t in (self.c_count, self.c_source, self.c_updated, self.c_checked):
                t.set("-")
            if s.car_db_error:
                self.show_car_list_result(s.car_db_error, ok=False)
            return
        self.c_count.set(f"{s.car_count:,}")
        self.c_source.set({"remote": "Downloaded", "bundled": "Shipped with app"}.get(s.car_list_source, "-"))
        self.c_updated.set(iso_to_local(s.car_list_updated_at) if s.car_list_updated_at else "-")
        self.c_checked.set(iso_to_local(s.car_list_checked_at) if s.car_list_checked_at else "Never")

