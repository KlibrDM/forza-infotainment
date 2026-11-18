"""Generate web/public/maps/placeholder.svg - a stylised 4096x4096 stand-in map.

The grid labels show the world coordinates (metres) that match the default
calibration in web/src/config/map.ts (centre = 0,0; 0.4096 px per metre).
"""

from __future__ import annotations

import math
import random
from pathlib import Path

SIZE = 4096
PX_PER_M = 0.4096
OUT = Path(__file__).resolve().parent.parent / "web" / "public" / "maps" / "placeholder.svg"


def world_to_px(x: float, z: float) -> tuple[float, float]:
    return SIZE / 2 + x * PX_PER_M, SIZE / 2 - z * PX_PER_M


def blob(cx: float, cy: float, r: float, rng: random.Random, n: int = 28, jitter: float = 0.18) -> str:
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        rr = r * (1 + rng.uniform(-jitter, jitter))
        pts.append(f"{cx + rr * math.cos(a):.0f},{cy + rr * math.sin(a):.0f}")
    return "M" + " L".join(pts) + " Z"


def main() -> None:
    rng = random.Random(6)
    parts: list[str] = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{SIZE}" height="{SIZE}" viewBox="0 0 {SIZE} {SIZE}">',
        "<defs><radialGradient id='land' cx='50%' cy='50%' r='60%'>"
        "<stop offset='0' stop-color='#2a3140'/><stop offset='1' stop-color='#1d222c'/></radialGradient></defs>",
        f'<rect width="{SIZE}" height="{SIZE}" fill="#0f1a26"/>',
        f'<path d="{blob(SIZE / 2, SIZE / 2, SIZE * 0.44, rng, 48, 0.08)}" fill="url(#land)"/>',
    ]
    # Lakes and parks
    for _ in range(7):
        cx, cy = rng.uniform(900, 3200), rng.uniform(900, 3200)
        parts.append(f'<path d="{blob(cx, cy, rng.uniform(70, 190), rng)}" fill="#14283a"/>')
    for _ in range(10):
        cx, cy = rng.uniform(700, 3400), rng.uniform(700, 3400)
        parts.append(f'<path d="{blob(cx, cy, rng.uniform(80, 220), rng)}" fill="#1f3326" opacity="0.8"/>')

    # 1 km grid with world-coordinate labels
    step_m = 1000
    for k in range(-5, 6):
        x, _ = world_to_px(k * step_m, 0)
        _, y = world_to_px(0, k * step_m)
        major = k == 0
        stroke = "#3b4558" if major else "#262d3a"
        parts.append(f'<line x1="{x:.0f}" y1="0" x2="{x:.0f}" y2="{SIZE}" stroke="{stroke}" stroke-width="{4 if major else 2}"/>')
        parts.append(f'<line x1="0" y1="{y:.0f}" x2="{SIZE}" y2="{y:.0f}" stroke="{stroke}" stroke-width="{4 if major else 2}"/>')
        parts.append(f'<text x="{x + 8:.0f}" y="40" fill="#56627a" font-size="28" font-family="sans-serif">X {k * step_m}</text>')
        parts.append(f'<text x="12" y="{y - 10:.0f}" fill="#56627a" font-size="28" font-family="sans-serif">Z {k * step_m}</text>')

    # Roads: a ring road, a few highways and local streets
    ring = " ".join(
        f"{'M' if i == 0 else 'L'}{world_to_px(2500 * math.cos(a), 2500 * math.sin(a))[0]:.0f},"
        f"{world_to_px(2500 * math.cos(a), 2500 * math.sin(a))[1]:.0f}"
        for i, a in enumerate([2 * math.pi * j / 120 for j in range(121)])
    )
    roads = [ring]
    for _ in range(6):
        a = rng.uniform(0, math.pi)
        x1, y1 = SIZE / 2 + 1900 * math.cos(a), SIZE / 2 + 1900 * math.sin(a)
        x2, y2 = SIZE / 2 - 1900 * math.cos(a), SIZE / 2 - 1900 * math.sin(a)
        mx, my = SIZE / 2 + rng.uniform(-400, 400), SIZE / 2 + rng.uniform(-400, 400)
        roads.append(f"M{x1:.0f},{y1:.0f} Q{mx:.0f},{my:.0f} {x2:.0f},{y2:.0f}")
    for path in roads:
        parts.append(f'<path d="{path}" fill="none" stroke="#11141a" stroke-width="30" stroke-linecap="round"/>')
        parts.append(f'<path d="{path}" fill="none" stroke="#c9a24a" stroke-width="16" stroke-linecap="round"/>')
    for _ in range(60):
        x, y = rng.uniform(600, 3500), rng.uniform(600, 3500)
        dx, dy = rng.choice([(1, 0), (0, 1), (0.7, 0.7), (0.7, -0.7)])
        length = rng.uniform(150, 500)
        parts.append(
            f'<line x1="{x:.0f}" y1="{y:.0f}" x2="{x + dx * length:.0f}" y2="{y + dy * length:.0f}" '
            'stroke="#4a5366" stroke-width="7" stroke-linecap="round"/>'
        )

    parts.append(
        f'<text x="{SIZE / 2}" y="{SIZE - 90}" text-anchor="middle" fill="#56627a" font-size="64" '
        'font-family="sans-serif" letter-spacing="12">PLACEHOLDER MAP</text>'
    )
    parts.append("</svg>")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text("\n".join(parts), encoding="utf-8")
    print(f"Wrote {OUT} ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
