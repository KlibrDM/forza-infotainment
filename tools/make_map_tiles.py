"""Cut map images into square WebP tiles for the web app's Leaflet tile layer.

Usage (from the repo root, needs Pillow: pip install -r requirements-dev.txt):

  python tools/make_map_tiles.py web/public/maps/tiles path/to/spring.avif path/to/summer.avif ...

Each source image goes to OUT_ROOT/<source name>/<x>/<y>.webp (column x, row y, counted from the top-left), at the
image's own resolution: the browser scales the tiles for every zoom level, just as it scaled the single image before.
All sources must have the same pixel size, since season maps share one calibration.

Every tile file is `tile size + 2 * bleed` pixels square: besides its own square it repeats `bleed` pixels of its
neighbours on each side (transparent past the image edge). The web app draws the tiles overlapping by that much, so
no hairline gaps show between them at fractional zoom levels or under the car view's 3D transform.

Cut tiles from full-quality originals, not from already compressed WebPs, so they are only lossy-compressed once.
Afterwards set `MAP_CONFIG.tiles` in web/src/config/map.ts to the tile size and bleed used here.
"""

from __future__ import annotations

import argparse
import math
import shutil
import sys
from pathlib import Path
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from PIL.Image import Image

DEFAULT_TILE_SIZE = 512
DEFAULT_BLEED = 2
DEFAULT_QUALITY = 80


def tile_grid(width: int, height: int, tile_size: int) -> tuple[int, int]:
    """Number of tile columns and rows needed to cover the image (the last ones may be partly outside it)."""
    return math.ceil(width / tile_size), math.ceil(height / tile_size)


def tile_box(column: int, row: int, tile_size: int, bleed: int) -> tuple[int, int, int, int]:
    """Image area (left, top, right, bottom) one tile file covers, bleed included; may reach outside the image."""
    left = column * tile_size - bleed
    top = row * tile_size - bleed
    return left, top, left + tile_size + 2 * bleed, top + tile_size + 2 * bleed


def cut_tile(image: Image, box: tuple[int, int, int, int]) -> Image:
    """The image inside `box`; parts outside the image are transparent."""
    from PIL import Image as PILImage

    left, top, right, bottom = box
    width, height = image.size
    if left >= 0 and top >= 0 and right <= width and bottom <= height:
        return image.crop(box)
    tile = PILImage.new("RGBA", (right - left, bottom - top), (0, 0, 0, 0))
    inside = (max(left, 0), max(top, 0), min(right, width), min(bottom, height))
    if inside[0] < inside[2] and inside[1] < inside[3]:
        tile.paste(image.crop(inside).convert("RGBA"), (inside[0] - left, inside[1] - top))
    return tile


def cut_tiles(
    image: Image,
    out_dir: Path,
    tile_size: int = DEFAULT_TILE_SIZE,
    bleed: int = DEFAULT_BLEED,
    quality: int = DEFAULT_QUALITY,
    lossless: bool = False,
) -> int:
    """Write the tiles of one image to out_dir/<x>/<y>.webp. Returns the number of tiles."""
    if tile_size < 1 or not 0 <= bleed < tile_size:
        raise ValueError("tile size must be positive and bleed between 0 and the tile size")
    image = image.convert("RGBA" if image.mode in ("RGBA", "LA", "P") else "RGB")
    columns, rows = tile_grid(image.width, image.height, tile_size)
    for x in range(columns):
        column_dir = out_dir / str(x)
        column_dir.mkdir(parents=True, exist_ok=True)
        for y in range(rows):
            tile = cut_tile(image, tile_box(x, y, tile_size, bleed))
            tile.save(column_dir / f"{y}.webp", "WEBP", quality=quality, lossless=lossless, method=6)
    return columns * rows


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Cut map images into WebP tiles for the web app.")
    parser.add_argument("out_root", type=Path, help="output folder, e.g. web/public/maps/tiles")
    parser.add_argument("sources", type=Path, nargs="+", help="map images; each goes to OUT_ROOT/<file name>/")
    parser.add_argument("--tile-size", type=int, default=DEFAULT_TILE_SIZE, help="tile side in pixels, without bleed")
    parser.add_argument("--bleed", type=int, default=DEFAULT_BLEED, help="pixels repeated from each neighbour")
    parser.add_argument("--quality", type=int, default=DEFAULT_QUALITY, help="WebP quality (0-100)")
    parser.add_argument("--overwrite", action="store_true", help="replace existing tile folders")
    args = parser.parse_args(argv)

    try:
        from PIL import Image as PILImage
    except ImportError:
        print("Pillow is missing: pip install -r requirements-dev.txt", file=sys.stderr)
        return 1
    PILImage.MAX_IMAGE_PIXELS = None  # map images are far larger than Pillow's decompression-bomb guard

    # Check everything before writing anything.
    targets = [(source, args.out_root / source.stem) for source in args.sources]
    size = None
    for source, out_dir in targets:
        if not source.is_file():
            print(f"{source}: not found", file=sys.stderr)
            return 1
        if out_dir.exists() and any(out_dir.iterdir()) and not args.overwrite:
            print(f"{out_dir} already has files; pass --overwrite to replace them", file=sys.stderr)
            return 1
        with PILImage.open(source) as image:  # reads the header only
            if size is not None and image.size != size:
                print(f"{source}: {image.size[0]}x{image.size[1]}, expected {size[0]}x{size[1]}", file=sys.stderr)
                return 1
            size = image.size

    for source, out_dir in targets:
        if out_dir.exists():
            shutil.rmtree(out_dir)
        with PILImage.open(source) as image:
            count = cut_tiles(image, out_dir, args.tile_size, args.bleed, args.quality)
        print(f"{source.name}: {count} tiles -> {out_dir}", flush=True)

    print(f"MAP_CONFIG: width {size[0]}, height {size[1]}, tiles {{ size: {args.tile_size}, bleed: {args.bleed} }}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
