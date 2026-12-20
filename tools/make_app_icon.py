"""Writes the app icon as a Windows .ico, for the .exe that scripts/build_exe.ps1 builds.

The window and taskbar icon is drawn at runtime (``ui/theme.app_icon``); Explorer only
shows the icon embedded in the .exe, so the build renders the same drawing to a file and
hands it to PyInstaller (``--icon``). No binary asset is committed.

Usage (from the repo root, needs PySide6):  python tools/make_app_icon.py build/app.ico
"""

from __future__ import annotations

import argparse
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

SIZES = (16, 24, 32, 48, 64, 128, 256)


def build_ico(images: list[tuple[int, bytes]]) -> bytes:
    """Packs square PNG images, given as ``(size, png_bytes)``, into one .ico file.

    Windows (Vista and later) reads PNG data in every entry. A size of 256 is
    stored as 0 in the directory, as the format requires.
    """
    if not images:
        raise ValueError("an icon needs at least one image")
    header = struct.pack("<HHH", 0, 1, len(images))
    offset = len(header) + 16 * len(images)
    entries = []
    for size, png in images:
        if not 1 <= size <= 256:
            raise ValueError(f"icon size {size} is outside 1..256")
        dim = 0 if size == 256 else size
        entries.append(struct.pack("<BBBBHHII", dim, dim, 0, 0, 1, 32, len(png), offset))
        offset += len(png)
    return header + b"".join(entries) + b"".join(png for _, png in images)


def render_pngs(sizes: tuple[int, ...] = SIZES) -> list[tuple[int, bytes]]:
    """Renders ``app_icon()`` at each size to PNG bytes (needs PySide6)."""
    from PySide6.QtCore import QBuffer, QIODevice
    from PySide6.QtGui import QGuiApplication

    from forza_infotainment.ui.theme import app_icon

    _app = QGuiApplication.instance() or QGuiApplication(["make_app_icon", "-platform", "offscreen"])
    icon = app_icon()
    out = []
    for size in sizes:
        image = icon.pixmap(size, size).toImage()
        if image.width() != size or image.height() != size:
            raise RuntimeError(f"rendered {image.width()}x{image.height()} for size {size}")
        buf = QBuffer()
        buf.open(QIODevice.OpenModeFlag.WriteOnly)
        if not image.save(buf, "PNG"):
            raise RuntimeError(f"could not encode the {size} px icon")
        out.append((size, bytes(buf.data())))
    return out


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("output", type=Path, help="where to write the .ico")
    args = parser.parse_args(argv)
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_bytes(build_ico(render_pngs()))
    print(f"Wrote {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
