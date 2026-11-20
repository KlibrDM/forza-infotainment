"""Colors and Qt stylesheet for the desktop UI."""

from __future__ import annotations

from PySide6.QtCore import QRectF, Qt
from PySide6.QtGui import QColor, QFont, QIcon, QPainter, QPainterPath, QPen, QPixmap


class C:
    BG = "#0e1014"
    SIDEBAR = "#12151b"
    SURFACE = "#181c24"
    SURFACE_2 = "#1f2430"
    BORDER = "#272d3a"
    TEXT = "#e8eaf0"
    MUTED = "#8b93a7"
    ACCENT = "#ff5a36"
    ACCENT_HOVER = "#ff7452"
    ACCENT_PRESSED = "#e24a28"
    OK = "#2fd17c"
    WARN = "#ffb547"
    ERR = "#ff5d6c"
    INFO = "#5aa9ff"


STYLESHEET = f"""
* {{
    font-family: "Segoe UI Variable Text", "Segoe UI", "Inter", "Helvetica Neue", Arial, sans-serif;
    font-size: 10pt;
    color: {C.TEXT};
}}
QMainWindow, QWidget#Root {{ background: {C.BG}; }}
QWidget#Page {{ background: {C.BG}; }}
QScrollArea, QScrollArea > QWidget > QWidget {{ background: transparent; border: none; }}

/* Sidebar */
QFrame#Sidebar {{ background: {C.SIDEBAR}; border-right: 1px solid {C.BORDER}; }}
QLabel#Brand {{ font-size: 13pt; font-weight: 700; }}
QLabel#BrandSub {{ color: {C.MUTED}; font-size: 8.5pt; }}
QPushButton#NavButton {{
    text-align: left; padding: 10px 14px; border: none; border-radius: 10px;
    background: transparent; color: {C.MUTED}; font-weight: 600;
}}
QPushButton#NavButton:hover {{ background: {C.SURFACE}; color: {C.TEXT}; }}
QPushButton#NavButton:checked {{ background: {C.SURFACE_2}; color: {C.TEXT}; border-left: 3px solid {C.ACCENT}; }}

/* Page header */
QLabel#PageTitle {{ font-size: 18pt; font-weight: 700; }}
QLabel#PageSubtitle {{ color: {C.MUTED}; font-size: 10pt; }}

/* Cards */
QFrame#Card {{ background: {C.SURFACE}; border: 1px solid {C.BORDER}; border-radius: 14px; }}
QLabel#CardTitle {{ font-size: 11.5pt; font-weight: 700; }}
QLabel#CardSubtitle, QLabel#Muted {{ color: {C.MUTED}; }}
QLabel#Hint {{ color: {C.MUTED}; font-size: 9pt; }}
QFrame#Callout {{ background: {C.SURFACE_2}; border-radius: 10px; border-left: 3px solid {C.INFO}; }}
QFrame#CalloutWarn {{ background: {C.SURFACE_2}; border-radius: 10px; border-left: 3px solid {C.WARN}; }}

/* Steps */
QLabel#StepNumber {{
    background: {C.SURFACE_2}; color: {C.ACCENT}; font-weight: 700; border-radius: 13px;
    min-width: 26px; max-width: 26px; min-height: 26px; max-height: 26px;
}}

/* Stat tiles */
QFrame#Tile {{ background: {C.SURFACE_2}; border-radius: 10px; }}
QLabel#TileLabel {{ color: {C.MUTED}; font-size: 8.5pt; font-weight: 600; }}
QLabel#TileValue {{ font-size: 14pt; font-weight: 700; }}
QLabel#BigValue {{ font-size: 26pt; font-weight: 800; }}

/* Copyable values */
QLabel#Mono {{
    font-family: "Cascadia Mono", "Consolas", "JetBrains Mono", monospace; font-size: 10pt;
    background: {C.BG}; border: 1px solid {C.BORDER}; border-radius: 8px; padding: 6px 10px;
}}

/* Buttons */
QPushButton {{
    background: {C.SURFACE_2}; border: 1px solid {C.BORDER}; border-radius: 9px;
    padding: 8px 14px; font-weight: 600;
}}
QPushButton:hover {{ border-color: {C.MUTED}; }}
QPushButton:pressed {{ background: {C.BORDER}; }}
QPushButton:disabled {{ color: {C.MUTED}; border-color: {C.SURFACE_2}; }}
QPushButton#Primary {{ background: {C.ACCENT}; border: none; color: white; padding: 10px 18px; }}
QPushButton#Primary:hover {{ background: {C.ACCENT_HOVER}; }}
QPushButton#Primary:pressed {{ background: {C.ACCENT_PRESSED}; }}
QPushButton#Danger {{ background: transparent; border: 1px solid {C.ERR}; color: {C.ERR}; padding: 10px 18px; }}
QPushButton#Danger:hover {{ background: rgba(255,93,108,0.12); }}
QPushButton#Ghost {{ background: transparent; border: none; color: {C.MUTED}; padding: 6px 8px; }}
QPushButton#Ghost:hover {{ color: {C.TEXT}; background: {C.SURFACE_2}; }}

/* Inputs */
QSpinBox, QComboBox {{
    background: {C.BG}; border: 1px solid {C.BORDER}; border-radius: 8px; padding: 6px 8px; min-width: 90px;
}}
QSpinBox:focus, QComboBox:focus {{ border-color: {C.ACCENT}; }}
QSpinBox:disabled {{ color: {C.MUTED}; }}
QSpinBox::up-button, QSpinBox::down-button {{ width: 0; border: none; }}
QComboBox QAbstractItemView {{ background: {C.SURFACE}; border: 1px solid {C.BORDER}; selection-background-color: {C.SURFACE_2}; }}
QCheckBox {{ spacing: 8px; }}
QCheckBox::indicator {{ width: 16px; height: 16px; border-radius: 4px; border: 1px solid {C.MUTED}; background: {C.BG}; }}
QCheckBox::indicator:checked {{ background: {C.ACCENT}; border-color: {C.ACCENT}; }}

QPlainTextEdit#LogView {{
    background: {C.BG}; border: 1px solid {C.BORDER}; border-radius: 10px; padding: 8px;
    font-family: "Cascadia Mono", "Consolas", monospace; font-size: 9pt;
}}
QScrollBar:vertical {{ background: transparent; width: 10px; margin: 2px; }}
QScrollBar::handle:vertical {{ background: {C.BORDER}; border-radius: 4px; min-height: 30px; }}
QScrollBar::handle:vertical:hover {{ background: {C.MUTED}; }}
QScrollBar::add-line:vertical, QScrollBar::sub-line:vertical,
QScrollBar::add-page:vertical, QScrollBar::sub-page:vertical {{ height: 0; background: none; }}
QToolTip {{ background: {C.SURFACE_2}; color: {C.TEXT}; border: 1px solid {C.BORDER}; padding: 4px 8px; }}
"""


def app_icon() -> QIcon:
    """Gauge-style icon drawn at runtime (no binary assets needed)."""
    icon = QIcon()
    for size in (16, 24, 32, 48, 64, 128, 256):
        pm = QPixmap(size, size)
        pm.fill(Qt.GlobalColor.transparent)
        p = QPainter(pm)
        p.setRenderHint(QPainter.RenderHint.Antialiasing)
        r = QRectF(0, 0, size, size)
        path = QPainterPath()
        path.addRoundedRect(r, size * 0.22, size * 0.22)
        p.fillPath(path, QColor(C.SURFACE_2))
        pen_w = max(1.5, size * 0.09)
        arc = r.adjusted(size * 0.2, size * 0.2, -size * 0.2, -size * 0.2)
        p.setPen(QPen(QColor(C.BORDER), pen_w, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap))
        p.drawArc(arc, -40 * 16, 260 * 16)
        p.setPen(QPen(QColor(C.ACCENT), pen_w, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap))
        p.drawArc(arc, 60 * 16, 160 * 16)
        p.setPen(QPen(QColor(C.TEXT), max(1.0, size * 0.06), Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap))
        c = r.center()
        p.drawLine(c, c + (arc.topRight() - c) * 0.75)
        p.end()
        icon.addPixmap(pm)
    return icon


def base_font() -> QFont:
    f = QFont("Segoe UI Variable Text")
    f.setPointSizeF(10)
    return f
