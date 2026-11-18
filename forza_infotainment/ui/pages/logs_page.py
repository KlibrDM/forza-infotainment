"""'Logs' section: live application log."""

from __future__ import annotations

import logging

from PySide6.QtCore import QObject, QUrl, Signal
from PySide6.QtGui import QDesktopServices, QTextCursor
from PySide6.QtWidgets import QHBoxLayout, QPlainTextEdit

from forza_infotainment.paths import log_dir
from forza_infotainment.ui.widgets import Card, Page, button


class _Emitter(QObject):
    record = Signal(str)


class QtLogHandler(logging.Handler):
    """Thread-safe bridge from :mod:`logging` to the Qt UI thread."""

    def __init__(self) -> None:
        super().__init__(logging.INFO)
        self.emitter = _Emitter()
        self.setFormatter(logging.Formatter("%(asctime)s  %(levelname)-7s  %(message)s", "%H:%M:%S"))

    def emit(self, record: logging.LogRecord) -> None:
        try:
            self.emitter.record.emit(self.format(record))
        except RuntimeError:  # emitter deleted during shutdown
            pass


class LogsPage(Page):
    def __init__(self, handler: QtLogHandler) -> None:
        super().__init__("Logs", "Diagnostic messages from the listener and the web server.")
        card = Card("Activity")
        self.view = QPlainTextEdit()
        self.view.setObjectName("LogView")
        self.view.setReadOnly(True)
        self.view.setMaximumBlockCount(2000)
        self.view.setMinimumHeight(420)
        card.body.addWidget(self.view)
        row = QHBoxLayout()
        row.addStretch(1)
        row.addWidget(button("Clear", None, self.view.clear))
        row.addWidget(button("Open log folder", None, self._open_folder))
        card.body.addLayout(row)
        self.content.addWidget(card, 1)
        handler.emitter.record.connect(self._append)

    def _append(self, line: str) -> None:
        bar = self.view.verticalScrollBar()
        at_bottom = bar.value() >= bar.maximum() - 4
        self.view.appendPlainText(line)
        if at_bottom:
            self.view.moveCursor(QTextCursor.MoveOperation.End)

    def _open_folder(self) -> None:
        directory = log_dir()
        directory.mkdir(parents=True, exist_ok=True)
        QDesktopServices.openUrl(QUrl.fromLocalFile(str(directory)))
