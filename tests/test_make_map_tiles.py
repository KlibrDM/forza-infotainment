import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

from make_map_tiles import cut_tiles, main, tile_box, tile_grid  # noqa: E402


def test_tile_grid_covers_the_image():
    assert tile_grid(8192, 8192, 512) == (16, 16)
    assert tile_grid(1000, 600, 256) == (4, 3)
    assert tile_grid(256, 256, 256) == (1, 1)


def test_tile_box_adds_bleed_on_every_side():
    assert tile_box(0, 0, 512, 2) == (-2, -2, 514, 514)
    assert tile_box(3, 1, 512, 2) == (1534, 510, 2050, 1026)
    assert tile_box(1, 1, 256, 0) == (256, 256, 512, 512)


def _pattern(width: int, height: int):
    """An image where every pixel's colour encodes its position, so misplaced pixels show up."""
    Image = pytest.importorskip("PIL.Image")
    image = Image.new("RGB", (width, height))
    image.putdata([(x % 256, y % 256, (x // 256) * 16 + y // 256) for y in range(height) for x in range(width)])
    return image


def test_cut_tiles_writes_overlapping_tiles(tmp_path):
    Image = pytest.importorskip("PIL.Image")
    source = _pattern(300, 200)
    count = cut_tiles(source, tmp_path, tile_size=128, bleed=2, lossless=True)

    assert count == 3 * 2
    assert sorted(p.relative_to(tmp_path).as_posix() for p in tmp_path.rglob("*.webp")) == [
        "0/0.webp", "0/1.webp", "1/0.webp", "1/1.webp", "2/0.webp", "2/1.webp",
    ]
    for path in tmp_path.rglob("*.webp"):
        with Image.open(path) as tile:
            assert tile.size == (132, 132)

    # An inner tile repeats its neighbours' pixels in the bleed, exactly where they sit in the source.
    with Image.open(tmp_path / "1" / "0.webp") as tile:
        tile = tile.convert("RGBA")
        for x, y in [(0, 2), (2, 2), (131, 60), (66, 131)]:
            sx, sy = 128 - 2 + x, -2 + y
            assert tile.getpixel((x, y))[:3] == source.getpixel((sx, sy)), (x, y)
        # Above the image (row -2 and -1) is transparent.
        assert tile.getpixel((50, 0))[3] == 0
        assert tile.getpixel((50, 2))[3] == 255

    # The last column only partly covers the image: the rest is transparent.
    with Image.open(tmp_path / "2" / "1.webp") as tile:
        tile = tile.convert("RGBA")
        # Source x 254..299 -> tile x 0..45, source y 126..199 -> tile y 0..73.
        assert tile.getpixel((45, 73)) == (*source.getpixel((299, 199)), 255)
        assert tile.getpixel((46, 73))[3] == 0
        assert tile.getpixel((45, 74))[3] == 0


def test_main_refuses_to_overwrite_and_checks_sizes(tmp_path, capsys):
    pytest.importorskip("PIL.Image")
    spring, winter, odd = tmp_path / "spring.png", tmp_path / "winter.png", tmp_path / "odd.png"
    _pattern(300, 200).save(spring)
    _pattern(300, 200).save(winter)
    _pattern(200, 200).save(odd)
    out = tmp_path / "tiles"

    assert main([str(out), str(spring), str(winter), "--tile-size", "128"]) == 0
    assert (out / "spring" / "2" / "1.webp").is_file()
    assert (out / "winter" / "0" / "0.webp").is_file()

    assert main([str(out), str(spring), "--tile-size", "128"]) == 1
    assert "--overwrite" in capsys.readouterr().err
    assert main([str(out), str(spring), "--tile-size", "256", "--overwrite"]) == 0
    assert not (out / "spring" / "2").exists()  # old tiles are removed, not mixed with new ones

    assert main([str(tmp_path / "other"), str(spring), str(odd)]) == 1
    assert "expected 300x200" in capsys.readouterr().err
    assert not (tmp_path / "other").exists()  # nothing written when a check fails
