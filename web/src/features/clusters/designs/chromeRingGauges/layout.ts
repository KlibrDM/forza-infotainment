import type { Sweep } from "@/features/clusters/lib/gauge";
import type { StageRect } from "@/features/clusters/lib/stage";

/** White print and needles on black faces, set in polished chrome rings. */
export const INK = "#f4f4f5";
export const CAPTION = "#d4d4d8";
export const RED = "#e8321e";

/**
 * Both big dials start at the bottom (0 at 6 o'clock, needle hanging down) and run clockwise round the left and over
 * the top to just below 3 o'clock.
 */
export const MAIN_SWEEP: Sweep = { start: 180, end: 455 };
/** Oil pressure: over the top, low on the left, high on the right. */
export const OIL_SWEEP: Sweep = { start: -100, end: 100 };
/** Fuel: empty at the bottom, up the left side to full at the upper left (the right side hides behind the rev counter). */
export const FUEL_SWEEP: Sweep = { start: 180, end: 320 };
/** Coolant: cold at the bottom, up the right side to hot at the upper right (mirrors the fuel gauge). */
export const TEMP_SWEEP: Sweep = { start: 180, end: 40 };

/** A dial's centre and the outer radius of its ticks, in design units. The chrome ring sits just outside. */
export type DialSpot = { cx: number; cy: number; r: number };

export type ChromeRingLayout = {
  width: number;
  height: number;
  rpm: DialSpot;
  speed: DialSpot;
  oil: DialSpot;
  fuel: DialSpot;
  temp: DialSpot;
  /** The small window that shows the gear (where the real one has its odometer). */
  display: StageRect;
};

/**
 * Like the real thing: rev counter left, speedometer right, the oil pressure dial raised between them, and the fuel and
 * coolant dials tucked behind the outer lower edges of the big ones.
 */
const LANDSCAPE: ChromeRingLayout = {
  width: 2000,
  height: 900,
  rpm: { cx: 560, cy: 460, r: 330 },
  speed: { cx: 1440, cy: 460, r: 330 },
  oil: { cx: 1000, cy: 225, r: 140 },
  fuel: { cx: 205, cy: 690, r: 150 },
  temp: { cx: 1795, cy: 690, r: 150 },
  display: { x: 885, y: 690, width: 230, height: 100 },
};

/** Phones and tablets held upright: the big dials stacked with the gear window between, the small dials in a row underneath. */
const PORTRAIT: ChromeRingLayout = {
  width: 1000,
  height: 2040,
  rpm: { cx: 500, cy: 430, r: 320 },
  speed: { cx: 500, cy: 1240, r: 320 },
  oil: { cx: 500, cy: 1860, r: 120 },
  fuel: { cx: 175, cy: 1860, r: 120 },
  temp: { cx: 825, cy: 1860, r: 120 },
  display: { x: 400, y: 800, width: 200, height: 70 },
};

/** The layout for a cluster area of this size (in any unit). */
export const layoutFor = (width: number, height: number): ChromeRingLayout =>
  width > 0 && height > 0 && width / height < 1 ? PORTRAIT : LANDSCAPE;
