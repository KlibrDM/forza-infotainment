"""Reusable UI building blocks."""

from __future__ import annotations

from typing import Callable

from PySide6.QtCore import QSize, Qt, QTimer, QUrl
from PySide6.QtGui import QDesktopServices, QGuiApplication, QResizeEvent
from PySide6.QtWidgets import (
    QFrame,
    QHBoxLayout,
    QLabel,
    QPushButton,
    QScrollArea,
    QSizePolicy,
    QVBoxLayout,
    QWidget,
)

from forza_infotainment.ui.theme import C


def label(text: str = "", obj: str | None = None, wrap: bool = False) -> QLabel:
    lbl = QLabel(text)
    if obj:
        lbl.setObjectName(obj)
    lbl.setWordWrap(wrap)
    lbl.setTextInteractionFlags(Qt.TextInteractionFlag.TextSelectableByMouse)
    return lbl


def button(text: str, obj: str | None = None, on_click: Callable[[], None] | None = None) -> QPushButton:
    btn = QPushButton(text)
    if obj:
        btn.setObjectName(obj)
    btn.setCursor(Qt.CursorShape.PointingHandCursor)
    if on_click:
        btn.clicked.connect(on_click)
    return btn


class Card(QFrame):
    def __init__(self, title: str, subtitle: str = "", parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.setObjectName("Card")
        self.body = QVBoxLayout(self)
        self.body.setContentsMargins(22, 18, 22, 20)
        self.body.setSpacing(12)
        head = QVBoxLayout()
        head.setSpacing(2)
        head.addWidget(label(title, "CardTitle"))
        if subtitle:
            head.addWidget(label(subtitle, "CardSubtitle", wrap=True))
        self.body.addLayout(head)


class StatusPill(QLabel):
    """Colored dot + text, e.g. '● Listening'."""

    def __init__(self, text: str = "", color: str = C.MUTED) -> None:
        super().__init__()
        self.set(text, color)

    def set(self, text: str, color: str) -> None:
        self.setText(f'<span style="color:{color}">●</span>&nbsp;&nbsp;{text}')
        self.setStyleSheet(
            f"background:{C.SURFACE_2}; border-radius: 11px; padding: 4px 12px; font-weight:600;"
        )


class Tile(QFrame):
    """Small labelled value used for live stats."""

    def __init__(self, title: str, value: str = "-", big: bool = False) -> None:
        super().__init__()
        self.setObjectName("Tile")
        lay = QVBoxLayout(self)
        lay.setContentsMargins(14, 10, 14, 12)
        lay.setSpacing(2)
        lay.addWidget(label(title.upper(), "TileLabel"))
        self.value = label(value, "BigValue" if big else "TileValue")
        lay.addWidget(self.value)
        self.setSizePolicy(QSizePolicy.Policy.Expanding, QSizePolicy.Policy.Preferred)

    def set(self, value: str, color: str | None = None) -> None:
        if self.value.text() != value:
            self.value.setText(value)
        self.value.setStyleSheet(f"color:{color};" if color else "")


class ElidedLabel(QLabel):
    """Single-line label that shortens its text with "…" in the middle when it doesn't fit.

    A plain QLabel's minimum width is its whole text, so a long value (such as the web root path of a packaged build)
    forces the page wider than the window and adds a horizontal scrollbar. This one can shrink: the full text stays
    available through ``text()`` and the tooltip.
    """

    MIN_WIDTH = 80

    def __init__(self, text: str = "", obj: str | None = None) -> None:
        super().__init__()
        if obj:
            self.setObjectName(obj)
        self.setTextInteractionFlags(Qt.TextInteractionFlag.TextSelectableByMouse)
        self._full = ""
        self.setText(text)

    def setText(self, text: str) -> None:
        self._full = text
        self.setToolTip(text)
        self._elide()

    def text(self) -> str:
        return self._full

    def minimumSizeHint(self) -> QSize:
        hint = super().minimumSizeHint()
        return QSize(min(hint.width(), self.MIN_WIDTH), hint.height())

    def sizeHint(self) -> QSize:
        # Prefer the room for the whole text (layouts grow it when they can), but never require it.
        hint = super().sizeHint()
        full = self.fontMetrics().horizontalAdvance(self._full)
        shown = self.fontMetrics().horizontalAdvance(super().text())
        return QSize(hint.width() + max(0, full - shown), hint.height())

    def resizeEvent(self, event: QResizeEvent) -> None:
        super().resizeEvent(event)
        self._elide()

    def _elide(self) -> None:
        width = self.contentsRect().width()
        shown = self.fontMetrics().elidedText(self._full, Qt.TextElideMode.ElideMiddle, max(0, width))
        if super().text() != shown:
            super().setText(shown)


class CopyField(QWidget):
    """Read-only monospace value with Copy (and optional Open) buttons. Long values are shortened with "…"."""

    def __init__(self, caption: str = "", value: str = "", openable: bool = False) -> None:
        super().__init__()
        lay = QHBoxLayout(self)
        lay.setContentsMargins(0, 0, 0, 0)
        lay.setSpacing(8)
        if caption:
            cap = label(caption, "Muted")
            cap.setMinimumWidth(110)
            lay.addWidget(cap)
        # Elided so long values (paths) never force the page wider than the window; Copy/Open use the full text.
        self.value = ElidedLabel(value, "Mono")
        self.value.setSizePolicy(QSizePolicy.Policy.Expanding, QSizePolicy.Policy.Preferred)
        lay.addWidget(self.value, 1)
        self.copy_btn = button("Copy", "Ghost", self._copy)
        self.copy_btn.setToolTip("Copy to clipboard")
        lay.addWidget(self.copy_btn)
        self.open_btn: QPushButton | None = None
        if openable:
            self.open_btn = button("Open", "Ghost", self._open)
            self.open_btn.setToolTip("Open in your default browser")
            lay.addWidget(self.open_btn)

    def set(self, value: str) -> None:
        if self.value.text() != value:
            self.value.setText(value)

    def text(self) -> str:
        return self.value.text()

    def _copy(self) -> None:
        QGuiApplication.clipboard().setText(self.value.text())
        self.copy_btn.setText("Copied")
        QTimer.singleShot(1200, lambda: self.copy_btn.setText("Copy"))

    def _open(self) -> None:
        QDesktopServices.openUrl(QUrl(self.value.text()))


class Callout(QFrame):
    def __init__(self, html: str, warn: bool = False) -> None:
        super().__init__()
        self.setObjectName("CalloutWarn" if warn else "Callout")
        lay = QVBoxLayout(self)
        lay.setContentsMargins(14, 10, 14, 10)
        self.text = label(html, wrap=True)
        self.text.setTextFormat(Qt.TextFormat.RichText)
        self.text.setOpenExternalLinks(True)
        lay.addWidget(self.text)


class Step(QWidget):
    """Numbered instruction row with optional trailing widget."""

    def __init__(self, number: int, html: str, trailing: QWidget | None = None) -> None:
        super().__init__()
        lay = QHBoxLayout(self)
        lay.setContentsMargins(0, 2, 0, 2)
        lay.setSpacing(12)
        num = QLabel(str(number))
        num.setObjectName("StepNumber")
        num.setAlignment(Qt.AlignmentFlag.AlignCenter)
        lay.addWidget(num, 0, Qt.AlignmentFlag.AlignTop)
        col = QVBoxLayout()
        col.setSpacing(6)
        text = label(html, wrap=True)
        text.setTextFormat(Qt.TextFormat.RichText)
        col.addWidget(text)
        if trailing is not None:
            col.addWidget(trailing)
        lay.addLayout(col, 1)


class Page(QScrollArea):
    """Scrollable page with a title header; add content to ``self.content``."""

    def __init__(self, title: str, subtitle: str) -> None:
        super().__init__()
        self.setWidgetResizable(True)
        self.setFrameShape(QFrame.Shape.NoFrame)
        inner = QWidget()
        inner.setObjectName("Page")
        self.content = QVBoxLayout(inner)
        self.content.setContentsMargins(36, 30, 36, 30)
        self.content.setSpacing(18)
        self.content.addWidget(label(title, "PageTitle"))
        sub = label(subtitle, "PageSubtitle", wrap=True)
        self.content.addWidget(sub)
        self.content.addSpacing(4)
        self.setWidget(inner)

    def finish(self) -> None:
        self.content.addStretch(1)


def hline() -> QFrame:
    line = QFrame()
    line.setFixedHeight(1)
    line.setStyleSheet(f"background:{C.BORDER};")
    return line
