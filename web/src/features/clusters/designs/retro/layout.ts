import type { Sweep } from "@/features/clusters/lib/gauge";

/** Printed white, cream needles and a positive (dark on grey-green) LCD, as on a daytime early-90s dashboard. */
export const INK = "#f2f2ee";
export const CAPTION = "#c8c8c2";
export const NEEDLE = "#eadcb2";
export const RED = "#e0302a";

/** Both big dials: from about 7 o'clock round to 5 o'clock, open at the bottom. */
export const DIAL_SWEEP: Sweep = { start: -138, end: 138 };

/**
 * The small gauges: round dials pivoting in their centre, the scale spread evenly over the top, from about 10 to 2
 * o'clock (minimum on the left).
 */
export const SIDE_SWEEP: Sweep = { start: -62, end: 62 };

/** A gauge's pivot and the outer radius of its ticks, in design units. */
export type GaugeSpot = { cx: number; cy: number; r: number };

export type RetroLayout = {
  width: number;
  height: number;
  /** Corner radius of the face. */
  faceRadius: number;
  speed: GaugeSpot;
  rpm: GaugeSpot;
  coolant: GaugeSpot;
  fuel: GaugeSpot;
};

/** Side by side, like the real thing: speedometer left, rev counter right, small gauges low in the outer corners. */
const LANDSCAPE: RetroLayout = {
  width: 2000,
  height: 860,
  faceRadius: 90,
  speed: { cx: 650, cy: 420, r: 300 },
  rpm: { cx: 1350, cy: 420, r: 300 },
  coolant: { cx: 200, cy: 650, r: 140 },
  fuel: { cx: 1800, cy: 650, r: 140 },
};

/** Phones and tablets held upright: the dials stacked, the small gauges in the bottom corners. */
const PORTRAIT: RetroLayout = {
  width: 1000,
  height: 1940,
  faceRadius: 70,
  speed: { cx: 500, cy: 410, r: 340 },
  rpm: { cx: 500, cy: 1190, r: 340 },
  coolant: { cx: 240, cy: 1740, r: 160 },
  fuel: { cx: 760, cy: 1740, r: 160 },
};

/** The layout for a cluster area of this size (in any unit). */
export const layoutFor = (width: number, height: number): RetroLayout =>
  width > 0 && height > 0 && width / height < 1 ? PORTRAIT : LANDSCAPE;
