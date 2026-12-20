import struct
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

from make_app_icon import SIZES, build_ico, main  # noqa: E402


def _entries(ico: bytes) -> list[tuple[int, int, int, int]]:
    reserved, kind, count = struct.unpack_from("<HHH", ico, 0)
    assert (reserved, kind) == (0, 1)
    out = []
    for i in range(count):
        w, h, _, _, _, bpp, length, offset = struct.unpack_from("<BBBBHHII", ico, 6 + 16 * i)
        out.append((w, h, length, offset))
        assert bpp == 32
    return out


def test_build_ico_packs_each_image_after_the_directory():
    images = [(16, b"a" * 5), (256, b"b" * 7)]
    ico = build_ico(images)
    entries = _entries(ico)
    assert entries == [(16, 16, 5, 6 + 32), (0, 0, 7, 6 + 32 + 5)]
    assert ico[38:43] == b"aaaaa" and ico[43:] == b"b" * 7


def test_build_ico_rejects_bad_input():
    with pytest.raises(ValueError):
        build_ico([])
    with pytest.raises(ValueError):
        build_ico([(512, b"x")])


def test_main_writes_every_size(tmp_path):
    pytest.importorskip("PySide6.QtGui")
    out = tmp_path / "app.ico"
    assert main([str(out)]) == 0
    ico = out.read_bytes()
    entries = _entries(ico)
    assert [w or 256 for w, _, _, _ in entries] == list(SIZES)
    for _, _, length, offset in entries:
        assert ico[offset : offset + 8] == b"\x89PNG\r\n\x1a\n"
        assert offset + length <= len(ico)
