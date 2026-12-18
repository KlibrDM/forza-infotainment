/**
 * Geometry for round gauges, in SVG user units.
 *
 * Angles are in degrees, measured like a clock face: 0 = straight up (12 o'clock), 90 = right (3 o'clock),
 * 180 = down, 270 (or -90) = left. They grow clockwise.
 */

export type Point = { x: number; y: number };

/** The part of the circle a gauge uses: the minimum sits at `start`, the maximum at `end`. `end` may be below `start`
 *  for a scale that runs anticlockwise. */
export type Sweep = { start: number; end: number };

/** A tick on a gauge scale. */
export type Tick = { value: number; major: boolean };

const RAD = Math.PI / 180;

/** The point at `angle` on the circle of radius `r` around (cx, cy). */
export function polar(cx: number, cy: number, r: number, angle: number): Point {
  return { x: cx + r * Math.sin(angle * RAD), y: cy - r * Math.cos(angle * RAD) };
}

/** 0..1 position of `value` between `min` and `max`, clamped. 0 when the range is empty. */
export function fractionOf(value: number, min: number, max: number): number {
  if (!(max > min) || !Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, (value - min) / (max - min)));
}

/** Angle of a 0..1 position along a sweep. */
export function angleAt(sweep: Sweep, fraction: number): number {
  return sweep.start + (sweep.end - sweep.start) * fraction;
}

/** Angle of `value` on a sweep scaled from `min` to `max` (clamped to the sweep). */
export function valueAngle(value: number, min: number, max: number, sweep: Sweep): number {
  return angleAt(sweep, fractionOf(value, min, max));
}

const round = (n: number) => Math.round(n * 1000) / 1000;

/**
 * SVG path data for an arc of radius `r` from angle `from` to angle `to` (clockwise when `to` > `from`).
 * Sweeps of a full turn or more are capped just below 360°, which SVG arcs cannot draw.
 */
export function arcPath(cx: number, cy: number, r: number, from: number, to: number): string {
  const delta = Math.max(-359.99, Math.min(359.99, to - from));
  const start = polar(cx, cy, r, from);
  const end = polar(cx, cy, r, from + delta);
  const largeArc = Math.abs(delta) > 180 ? 1 : 0;
  const clockwise = delta >= 0 ? 1 : 0;
  return `M ${round(start.x)} ${round(start.y)} A ${r} ${r} 0 ${largeArc} ${clockwise} ${round(end.x)} ${round(end.y)}`;
}

/**
 * Ticks from `min` to `max`: a major tick every `majorStep`, split into `minorDivisions` parts by minor ticks
 * (1 = majors only). The last tick is `max` when the range is not a whole number of steps.
 */
export function buildTicks(min: number, max: number, majorStep: number, minorDivisions = 1): Tick[] {
  if (!(max > min) || !(majorStep > 0)) return [];
  const divisions = Math.max(1, Math.round(minorDivisions));
  const step = majorStep / divisions;
  const count = Math.floor((max - min) / step + 1e-9);
  const ticks: Tick[] = [];
  for (let i = 0; i <= count; i++) {
    // Rounded, so 0.1-style steps don't drift (0.30000000000000004).
    ticks.push({ value: Math.round((min + i * step) * 1e6) / 1e6, major: i % divisions === 0 });
  }
  if (ticks[ticks.length - 1].value < max) ticks.push({ value: max, major: true });
  return ticks;
}

/** Corner radii of a rectangle, clockwise from the top left. */
export type CornerRadii = { tl?: number; tr?: number; br?: number; bl?: number };

/** SVG path data for a rectangle with its own radius per corner (e.g. a bar rounded only at the top). */
export function roundedRectPath(x: number, y: number, width: number, height: number, radii: CornerRadii): string {
  const max = Math.min(width, height) / 2;
  const [tl, tr, br, bl] = [radii.tl, radii.tr, radii.br, radii.bl].map((r) => Math.min(max, Math.max(0, r ?? 0)));
  return [
    `M ${x + tl} ${y}`,
    `H ${x + width - tr}`,
    tr ? `A ${tr} ${tr} 0 0 1 ${x + width} ${y + tr}` : "",
    `V ${y + height - br}`,
    br ? `A ${br} ${br} 0 0 1 ${x + width - br} ${y + height}` : "",
    `H ${x + bl}`,
    bl ? `A ${bl} ${bl} 0 0 1 ${x} ${y + height - bl}` : "",
    `V ${y + tl}`,
    tl ? `A ${tl} ${tl} 0 0 1 ${x + tl} ${y}` : "",
    "Z",
  ]
    .filter(Boolean)
    .join(" ");
}

/** SVG path data through `points` with straight segments, closed when `close` is set. */
export function polylinePath(points: Point[], close = false): string {
  const path = points.map((p, i) => `${i ? "L" : "M"} ${round(p.x)} ${round(p.y)}`).join(" ");
  return close && points.length ? `${path} Z` : path;
}
