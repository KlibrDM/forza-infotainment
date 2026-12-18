import type { DigitalGauge } from "@/features/clusters/designs/ultraModernDigital/layout";
import type { Point } from "@/features/clusters/lib/gauge";
import { buildOutline, lengthsBetween, nearestLength, outlineAt, outlinePoints, smoothPath, type Offset } from "@/features/clusters/lib/outline";

/**
 * The speedometer's outline, traced from a photo of the real cluster (the rev counter is its mirror image, and its
 * own outline matched within a few pixels). Units are the dial's `r`, about half its height, from its centre; x
 * grows towards the map. It runs clockwise: in along the flat bottom, round the tight lower corner, up the far side,
 * over the long rounded upper corner and out along the gently rising top.
 */
const DIAL_CONTROLS: Point[] = [
  { x: 0.77, y: 1.017 },
  { x: 0, y: 1.017 },
  { x: -0.35, y: 1.017 },
  { x: -0.538, y: 1.0 },
  { x: -0.734, y: 0.941 },
  { x: -0.881, y: 0.797 },
  { x: -1.0, y: 0.64 },
  { x: -1.105, y: 0.465 },
  { x: -1.21, y: 0.276 },
  { x: -1.294, y: 0.063 },
  { x: -1.262, y: -0.161 },
  { x: -1.129, y: -0.35 },
  { x: -0.979, y: -0.503 },
  { x: -0.825, y: -0.626 },
  { x: -0.671, y: -0.738 },
  { x: -0.514, y: -0.829 },
  { x: -0.343, y: -0.881 },
  { x: -0.171, y: -0.92 },
  { x: 0, y: -0.944 },
  { x: 0.178, y: -0.965 },
  { x: 0.381, y: -0.986 },
  { x: 0.615, y: -1.003 },
  { x: 0.77, y: -1.014 },
];

export const DIAL = buildOutline(smoothPath(DIAL_CONTROLS, 8));
/** Where the scale's zero (on the bottom) and its end (on the top) sit, as arc lengths along `DIAL`. */
export const SCALE_START = nearestLength(DIAL, { x: -0.2, y: 1.017 });
export const SCALE_END = nearestLength(DIAL, { x: 0.643, y: -1.0 });

/**
 * The fuel gauge's tube, outside the speedometer's lower corner (the coolant gauge mirrors it), from empty (its end
 * under the dial) to full (its top).
 */
const SIDE_CONTROLS: Point[] = [
  { x: -0.92, y: 1.03 },
  { x: -1.08, y: 1.07 },
  { x: -1.19, y: 1.03 },
  { x: -1.31, y: 0.93 },
  { x: -1.4, y: 0.76 },
  { x: -1.43, y: 0.58 },
  { x: -1.41, y: 0.45 },
];

export const SIDE = buildOutline(smoothPath(SIDE_CONTROLS, 8));

/** Ticks lean this far towards the map, beyond square to the outline (0 = square). */
const TICK_LEAN = 0.8;

const sideOf = (g: DigitalGauge) => (g.open === "right" ? 1 : -1);

/** A point in the dial's units, placed on the stage (mirrored for a dial that opens left). */
export function place(g: DigitalGauge, p: Point): Point {
  return { x: g.cx + sideOf(g) * p.x * g.r, y: g.cy + p.y * g.r };
}

/** Arc length along `DIAL` of a 0..1 position on the scale. Outside 0..1 runs on past its ends. */
export const scaleLength = (fraction: number) => SCALE_START + (SCALE_END - SCALE_START) * fraction;

/** Points of `outline` from arc length `from` to `to`, `offset` (in `r`, positive inwards) off it, on the stage. */
export function placedPoints(
  g: DigitalGauge,
  outline: typeof DIAL,
  from: number,
  to: number,
  offset: Offset = 0,
  smoothing = 0,
): Point[] {
  return outlinePoints(outline, from, to, offset, smoothing).map((p) => place(g, p));
}

/**
 * A closed band between two offsets from `outline`, from `from` to `to`, on the stage. `smoothing` gives each edge's
 * smoothing window (see `outlinePoints`).
 */
export function bandPoints(
  g: DigitalGauge,
  outline: typeof DIAL,
  from: number,
  to: number,
  outer: Offset,
  inner: Offset,
  smoothing: [number, number] = [0, 0],
): Point[] {
  return [...placedPoints(g, outline, from, to, outer, smoothing[0]), ...placedPoints(g, outline, to, from, inner, smoothing[1])];
}

/**
 * A tick at arc length `s` of the dial: where it starts on the outline and its unit direction on the stage. Ticks
 * aren't square to the outline: they lean towards the map, as on the real cluster.
 */
export function tickAt(g: DigitalGauge, s: number): { start: Point; direction: Point } {
  const { point, normal } = outlineAt(DIAL, s);
  const x = normal.x + TICK_LEAN;
  const length = Math.hypot(x, normal.y) || 1;
  return { start: place(g, point), direction: { x: (sideOf(g) * x) / length, y: normal.y / length } };
}

/** A point on `outline` at arc length `s`, `offset` inwards, on the stage. */
export function placedAt(g: DigitalGauge, outline: typeof DIAL, s: number, offset = 0): Point {
  const { point, normal } = outlineAt(outline, s);
  return place(g, { x: point.x + normal.x * offset, y: point.y + normal.y * offset });
}

/**
 * A closed band along `DIAL` from `from` to `to` whose sides run along the ticks' lean rather than square to the
 * outline: each edge point is `near` to `far` (in `r`) in from the outline along the tick there. Its ends line up
 * with a tick or the needle.
 */
export function leaningBandPoints(g: DigitalGauge, from: number, to: number, near: number, far: number): Point[] {
  const along = (depth: number) => (s: number) => {
    const { start, direction } = tickAt(g, s);
    return { x: start.x + direction.x * depth * g.r, y: start.y + direction.y * depth * g.r };
  };
  const lengths = lengthsBetween(DIAL, from, to);
  return [...lengths.map(along(near)), ...lengths.reverse().map(along(far))];
}
