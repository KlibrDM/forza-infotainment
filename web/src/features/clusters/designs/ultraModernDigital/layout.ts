import type { StageRect } from "@/features/clusters/lib/stage";

export const INK = "#f4f4f5";
export const CAPTION = "#d4d4d8";
/** The glowing red of the scales, the needle's halo and the red zone. */
export const RED = "#ff3d1f";
export const ORANGE = "#ff9a1f";
export const COLD = "#3b82f6";
export const ACCENT = "#ffa31a";

/**
 * An open dial (its outline is in `shape.ts`): centre, size (`r`, about half its height) and the side it opens to,
 * towards the map. The speedometer opens right, the rev counter (its mirror image) left.
 */
export type DigitalGauge = { cx: number; cy: number; r: number; open: "left" | "right" };

export type DigitalLayout = {
  width: number;
  height: number;
  speed: DigitalGauge;
  rpm: DigitalGauge;
  /** The map's box and how far its edges fade out, as a share of its width and of its height. */
  map: StageRect & { fadeX: number; fadeY: number };
  /** Baseline of the text row under the dials (clock, class and gear). */
  footerY: number;
  footerSize: number;
  /** The radio station's box and text size. */
  station: StageRect;
  stationSize: number;
};

/** Wide screens: the dials left and right, the map fading out between them. Fixed 2000 × 820 design. */
export const LANDSCAPE: DigitalLayout = {
  width: 2000,
  height: 820,
  speed: { cx: 530, cy: 390, r: 300, open: "right" },
  rpm: { cx: 1470, cy: 390, r: 300, open: "left" },
  // From a little above the dials' top lines (y 86) to a little below their bottom lines (y 695); the fade hides the
  // overhang, so the visible map sits between them.
  map: { x: 600, y: 70, width: 800, height: 640, fadeX: 0.36, fadeY: 0.28 },
  footerY: 772,
  footerSize: 36,
  // Under the rev counter's readout, lined up with its unit.
  station: { x: 1330, y: 452, width: 300, height: 40 },
  stationSize: 24,
};

/**
 * Tall screens (phones in portrait): the dials side by side at the bottom, the map above them fading into them. The
 * map grows with the screen's height.
 */
export function portraitLayout(aspect: number): DigitalLayout {
  const width = 1000;
  const height = Math.round(Math.min(2100, Math.max(1300, width / Math.max(aspect, 0.1))));
  const r = 175;
  const cy = height - 300;
  return {
    width,
    height,
    speed: { cx: 282, cy, r, open: "right" },
    rpm: { cx: 718, cy, r, open: "left" },
    map: { x: 0, y: 0, width, height: cy + 40, fadeX: 0.1, fadeY: 0.26 },
    footerY: height - 60,
    footerSize: 34,
    // Top left of the map: the page's floating toolbar covers the top right.
    station: { x: 40, y: 40, width: 520, height: 56 },
    stationSize: 30,
  };
}

export function layoutFor(width: number, height: number): DigitalLayout {
  if (!(width > 0 && height > 0)) return LANDSCAPE;
  const aspect = width / height;
  return aspect >= 1 ? LANDSCAPE : portraitLayout(aspect);
}
