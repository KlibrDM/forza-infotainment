/**
 * Free-form gauge outlines: a smooth path through traced points, measured by its length, for scales that follow a
 * shape that isn't a circle (e.g. a digital cluster's dial). Positions along the outline are arc lengths from its
 * first point; offsets are distances along its normal, positive to the right of the direction of travel (inwards for
 * a shape traced clockwise on screen, where y points down).
 */
import type { Point } from "@/features/clusters/lib/gauge";

export type Outline = {
  points: Point[];
  /** Unit normals at each point, to the right of the direction of travel. */
  normals: Point[];
  /** Arc length from the first point to each point. */
  lengths: number[];
  /** Total length. */
  length: number;
};

/** Catmull-Rom spline through `controls`: `steps` points per segment, passing through every control point. */
export function smoothPath(controls: Point[], steps = 10): Point[] {
  if (controls.length < 3) return controls.slice();
  const out: Point[] = [];
  const last = controls.length - 1;
  for (let i = 0; i < last; i++) {
    const p0 = controls[Math.max(0, i - 1)];
    const p1 = controls[i];
    const p2 = controls[i + 1];
    const p3 = controls[Math.min(last, i + 2)];
    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const at = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
      out.push({ x: at(p0.x, p1.x, p2.x, p3.x), y: at(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  out.push(controls[last]);
  return out;
}

const unit = (x: number, y: number): Point => {
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
};

/** Lengths and normals for a path (at least two points). */
export function buildOutline(points: Point[]): Outline {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  }
  const normals = points.map((_, i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    const d = unit(b.x - a.x, b.y - a.y);
    return { x: -d.y, y: d.x };
  });
  return { points, normals, lengths, length: lengths[lengths.length - 1] };
}

/** The point and normal at arc length `s` (clamped to the outline). */
export function outlineAt(o: Outline, s: number): { point: Point; normal: Point } {
  const at = Math.min(o.length, Math.max(0, s));
  let lo = 0;
  let hi = o.lengths.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (o.lengths[mid] <= at) lo = mid;
    else hi = mid;
  }
  const span = o.lengths[hi] - o.lengths[lo];
  const t = span > 0 ? (at - o.lengths[lo]) / span : 0;
  const a = o.points[lo];
  const b = o.points[hi];
  const na = o.normals[lo];
  const nb = o.normals[hi];
  return {
    point: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
    normal: unit(na.x + (nb.x - na.x) * t, na.y + (nb.y - na.y) * t),
  };
}

/** A distance along the normal: fixed, or varying with the arc length. */
export type Offset = number | ((s: number) => number);

/**
 * Arc lengths from `from` to `to` (either way round, clamped to the outline): both ends and every point of the
 * outline between them, for drawing along it.
 */
export function lengthsBetween(o: Outline, from: number, to: number): number[] {
  const a = Math.min(o.length, Math.max(0, from));
  const b = Math.min(o.length, Math.max(0, to));
  const inner = o.lengths.filter((l) => l > Math.min(a, b) && l < Math.max(a, b));
  return [a, ...(a < b ? inner : inner.reverse()), b];
}

/** Samples per smoothing window: enough for a smooth curve, few enough to stay cheap. */
const SMOOTHING_SAMPLES = 17;

/**
 * The point and normal at arc length `s` of a smoothed copy of the outline: weighted averages over `window` either
 * side (more weight near `s`). A parallel curve far inside a tight corner folds over itself where the corner is
 * tighter than its offset; offsetting from the smoothed outline rounds the corner off instead.
 */
export function smoothedAt(o: Outline, s: number, window: number): { point: Point; normal: Point } {
  let x = 0;
  let y = 0;
  let nx = 0;
  let ny = 0;
  let total = 0;
  for (let i = 0; i < SMOOTHING_SAMPLES; i++) {
    const u = -1 + (2 * i) / (SMOOTHING_SAMPLES - 1);
    const weight = 1.001 - Math.abs(u);
    const { point, normal } = outlineAt(o, s + window * u);
    x += point.x * weight;
    y += point.y * weight;
    nx += normal.x * weight;
    ny += normal.y * weight;
    total += weight;
  }
  return { point: { x: x / total, y: y / total }, normal: unit(nx, ny) };
}

/**
 * Points along the outline from arc length `from` to `to` (either way round, ends included), each moved `offset` along
 * its normal: a parallel curve inside or outside the outline. With `smoothing`, offset from the outline smoothed over
 * that window (see `smoothedAt`), for curves far enough inside to fold at its corners.
 */
export function outlinePoints(o: Outline, from: number, to: number, offset: Offset = 0, smoothing = 0): Point[] {
  return lengthsBetween(o, from, to).map((s) => {
    const { point, normal } = smoothing > 0 ? smoothedAt(o, s, smoothing) : outlineAt(o, s);
    const d = typeof offset === "number" ? offset : offset(s);
    return { x: point.x + normal.x * d, y: point.y + normal.y * d };
  });
}

/** Arc length of the outline's point nearest to `p`. */
export function nearestLength(o: Outline, p: Point): number {
  let best = Infinity;
  let bestLength = 0;
  for (let i = 1; i < o.points.length; i++) {
    const a = o.points[i - 1];
    const b = o.points[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const span = dx * dx + dy * dy;
    const t = span > 0 ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / span)) : 0;
    const distance = Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y);
    if (distance < best) {
      best = distance;
      bestLength = o.lengths[i - 1] + t * Math.sqrt(span);
    }
  }
  return bestLength;
}
