import type { ImagePoint } from "@/lib/map/calibration";

/** Plain 2D geometry on image pixels (x right, y down), shared by the road graph and route tracking. */

export const distance = (a: ImagePoint, b: ImagePoint) => Math.hypot(b.x - a.x, b.y - a.y);

export const lerp = (a: ImagePoint, b: ImagePoint, t: number): ImagePoint => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

/** Closest point to `p` on the segment a-b: `t` is 0 at a and 1 at b, `distance` is from `p`. */
export function closestOnSegment(p: ImagePoint, a: ImagePoint, b: ImagePoint) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq));
  const point = { x: a.x + dx * t, y: a.y + dy * t };
  return { t, point, distance: distance(p, point) };
}

/**
 * Where the segments a-b and c-d cross, as `t` along a-b and `u` along c-d (both strictly inside 0..1), or null when
 * they don't cross or are parallel. Touching ends are not crossings.
 */
export function segmentCrossing(a: ImagePoint, b: ImagePoint, c: ImagePoint, d: ImagePoint) {
  const rx = b.x - a.x;
  const ry = b.y - a.y;
  const sx = d.x - c.x;
  const sy = d.y - c.y;
  const denominator = rx * sy - ry * sx;
  if (Math.abs(denominator) < 1e-9) return null;
  const qx = c.x - a.x;
  const qy = c.y - a.y;
  const t = (qx * sy - qy * sx) / denominator;
  const u = (qx * ry - qy * rx) / denominator;
  const eps = 1e-6;
  if (t <= eps || t >= 1 - eps || u <= eps || u >= 1 - eps) return null;
  return { t, u };
}

/** Length of a polyline. */
export function polylineLength(points: readonly ImagePoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += distance(points[i - 1], points[i]);
  return total;
}
