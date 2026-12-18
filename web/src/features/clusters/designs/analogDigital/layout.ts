import type { Sweep } from "@/features/clusters/lib/gauge";
import type { StageRect } from "@/features/clusters/lib/stage";

/** A round dial: centre and the outer radius of its ticks. */
export type DialSpot = { cx: number; cy: number; r: number };

export type AnalogDigitalLayout = {
  width: number;
  height: number;
  rpm: DialSpot;
  speed: DialSpot;
  /** Radius of the opaque disc behind each dial; it hides the map, giving it its rounded cut-outs. */
  disc: number;
  /** Outer radius of the small coolant and fuel arcs' ticks (around the dials), and their labels (inside the ticks). */
  sideRadius: number;
  sideLabelRadius: number;
  sideLabelSize: number;
  /** Radius of the side gauges' icon centres: inside the labels, clear of both the ticks and the dial. */
  sideIconRadius: number;
  map: StageRect & { radius: number };
  /** Background band across the top of the map (drawn under the dials) and the part of it left visible for text. */
  topBar: StageRect;
  topText: StageRect;
  /** How the top bar's text is laid out (see `TopBarText`). */
  topTextAlign: "spread" | "start";
  /** Background band under the map (landscape only) and the box for the clock. */
  bottomBar?: StageRect;
  bottomText: StageRect;
  /** Font sizes of the top bar's and the bottom box's text, in design units. */
  textSize: number;
  bottomTextSize: number;
};

/** Both dials: zero at the bottom, sweeping clockwise round to the lower right. */
export const DIAL_SWEEP: Sweep = { start: -165, end: 125 };
/** Coolant arc, lower left of the rev counter: cold at the bottom, hot at 9 o'clock. */
export const COOLANT_SWEEP: Sweep = { start: 228, end: 272 };
/** Fuel arc, lower right of the speedometer: empty at the bottom, full at 3 o'clock. */
export const FUEL_SWEEP: Sweep = { start: 132, end: 88 };

/**
 * How far the top bar's background reaches above the map, in design units: the map is a separate HTML layer, and
 * without this overlap rounding can leave a pixel row of map showing above the bar.
 */
const TOP_BAR_OVERLAP = 3;

/** Wide screens: dials left and right, the map between them. Fixed 1980 × 780 design. */
export const LANDSCAPE: AnalogDigitalLayout = {
  width: 1980,
  height: 780,
  rpm: { cx: 470, cy: 390, r: 290 },
  speed: { cx: 1510, cy: 390, r: 290 },
  disc: 312,
  sideRadius: 432,
  sideLabelRadius: 388,
  sideLabelSize: 26,
  sideIconRadius: 360,
  map: { x: 470, y: 120, width: 1040, height: 440, radius: 28 },
  topBar: { x: 470, y: 120 - TOP_BAR_OVERLAP, width: 1040, height: 54 + TOP_BAR_OVERLAP },
  // Between the dial discs at that height.
  topText: { x: 704, y: 120, width: 572, height: 54 },
  topTextAlign: "spread",
  bottomBar: { x: 470, y: 560, width: 1040, height: 92 },
  bottomText: { x: 744, y: 560, width: 492, height: 92 },
  textSize: 26,
  bottomTextSize: 32,
};

/**
 * Tall screens (phones in portrait): the map on top, the dials side by side below, cutting into its bottom edge.
 * The map grows with the screen's height, so tall phones aren't left with empty space.
 */
export function portraitLayout(aspect: number): AnalogDigitalLayout {
  const width = 1000;
  // aspect = width / height of the space available; keep between a squarish and a very tall design.
  const height = Math.round(Math.min(2100, Math.max(1300, width / Math.max(aspect, 0.1))));
  const dialY = height - 310;
  return {
    width,
    height,
    rpm: { cx: 280, cy: dialY, r: 160 },
    speed: { cx: 720, cy: dialY, r: 160 },
    disc: 180,
    sideRadius: 272,
    sideLabelRadius: 243,
    sideLabelSize: 20,
    sideIconRadius: 222,
    // Ends 100 units below the dial tops, so the discs cut two round bites out of its bottom edge.
    map: { x: 20, y: 20, width: 960, height: dialY - 120, radius: 40 },
    topBar: { x: 20, y: 20 - TOP_BAR_OVERLAP, width: 960, height: 68 + TOP_BAR_OVERLAP },
    // The page's floating toolbar covers the bar's right end on phones, so the text stays on the left half.
    topText: { x: 44, y: 20, width: 520, height: 68 },
    topTextAlign: "start",
    bottomText: { x: 330, y: height - 100, width: 340, height: 90 },
    textSize: 32,
    bottomTextSize: 30,
  };
}

/** Landscape layout from this width / height ratio up. */
export const LANDSCAPE_MIN_ASPECT = 1;

export function layoutFor(width: number, height: number): AnalogDigitalLayout {
  if (!(width > 0 && height > 0)) return LANDSCAPE;
  const aspect = width / height;
  return aspect >= LANDSCAPE_MIN_ASPECT ? LANDSCAPE : portraitLayout(aspect);
}
