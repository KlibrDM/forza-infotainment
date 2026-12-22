"""Convert road polylines (image pixel coordinates) into the compact road file the web app routes on.

Usage:
  python tools/make_road_network.py roads-pixels.json web/public/maps/roads.json --map-id autumn-v1

Input: a JSON list of polylines, each a flat list ``[x0, y0, x1, y1, ...]`` in the map image's pixel coordinates
(x right, y down), such as the ``roads-pixels.json`` written alongside the road overlay that is baked into the map
tiles. The road ends in that data often stop a few pixels short of the road they join; that is left as it is here
and handled by the web app's route finder (``web/src/lib/map/roads/roadGraph.ts``), which bridges such gaps.

Output: ``{"version": 1, "mapId": ..., "width": ..., "height": ..., "scale": S, "roads": [[x0, y0, dx1, dy1, ...]]}``.
Coordinates are integers in 1/S pixel: the first point is absolute and every later one is the difference from the
point before it, which keeps the file small. Points that round onto the previous one are dropped, as are roads left
with fewer than two points.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

FORMAT_VERSION = 1


def encode_road(flat: list[float], scale: int) -> list[int] | None:
    if len(flat) % 2:
        raise ValueError("a polyline needs an even number of values")
    points: list[tuple[int, int]] = []
    for i in range(0, len(flat), 2):
        p = (round(flat[i] * scale), round(flat[i + 1] * scale))
        if not points or p != points[-1]:
            points.append(p)
    if len(points) < 2:
        return None
    out = [points[0][0], points[0][1]]
    for (px, py), (x, y) in zip(points, points[1:]):
        out += [x - px, y - py]
    return out


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("source", type=Path, help="polylines in image pixels: [[x0, y0, x1, y1, ...], ...]")
    parser.add_argument("output", type=Path, help="road file to write, e.g. web/public/maps/roads.json")
    parser.add_argument("--map-id", required=True, help="MAP_CONFIG.id of the map the pixels belong to")
    parser.add_argument("--width", type=int, default=8192, help="map image width in pixels (default 8192)")
    parser.add_argument("--height", type=int, default=8192, help="map image height in pixels (default 8192)")
    parser.add_argument("--scale", type=int, default=2, help="coordinate steps per pixel (default 2: half pixels)")
    args = parser.parse_args(argv)

    if args.scale < 1:
        parser.error("--scale must be at least 1")
    source = json.loads(args.source.read_text(encoding="utf-8"))
    if not isinstance(source, list):
        parser.error("the source must be a JSON list of polylines")

    roads = [r for r in (encode_road(line, args.scale) for line in source) if r]
    data = {
        "version": FORMAT_VERSION,
        "mapId": args.map_id,
        "width": args.width,
        "height": args.height,
        "scale": args.scale,
        "roads": roads,
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
    points = sum(len(r) // 2 for r in roads)
    print(f"{len(roads)} roads, {points} points, {args.output.stat().st_size / 1024:.0f} KiB -> {args.output}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
