/** Every axis is split into this many steps, so all axes share the same grid lines. */
export const AXIS_DIVISIONS = 4;

/** Step multipliers (per power of ten) that give readable labels. */
const NICE_STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

/** The smallest readable step that is at least `raw`; with `integer`, a whole one (1, 2, 3, 4, 5, 6, 8, 10, ...). */
export function niceStep(raw: number, integer = false): number {
  if (!(raw > 0) || !Number.isFinite(raw)) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const fits = (s: number) => s * magnitude >= raw * (1 - 1e-9) && (!integer || Number.isInteger(s * magnitude));
  const factor = NICE_STEPS.find(fits) ?? 10;
  return Math.max(integer ? 1 : 0, factor * magnitude);
}

export type AxisRange = { min: number; max: number; step: number };

/**
 * A stable axis range for the visible data: it covers [dataMin, dataMax] and at least [floor, minTop], starts on a
 * multiple of the step and spans exactly `AXIS_DIVISIONS` readable steps. Nice boundaries mean the axis changes only
 * when the data crosses one, not on every sample. Missing data (null / non-finite) gives [floor, minTop]. `integer`
 * keeps the steps whole (for counts such as the gear).
 */
export function axisRange(
  dataMin: number | null,
  dataMax: number | null,
  floor: number,
  minTop: number,
  integer = false,
): AxisRange {
  const lo = Math.min(floor, dataMin !== null && Number.isFinite(dataMin) ? dataMin : floor);
  const hi = Math.max(minTop, dataMax !== null && Number.isFinite(dataMax) ? dataMax : minTop);
  let step = niceStep((hi - lo) / AXIS_DIVISIONS, integer);
  // Aligning the bottom to the step can push the top below the data: grow the step until it fits.
  for (let i = 0; i < 10; i++) {
    const min = Math.floor(lo / step) * step;
    const max = min + step * AXIS_DIVISIONS;
    if (max >= hi - 1e-9) return { min: clean(min), max: clean(max), step };
    step = niceStep(step * 1.01, integer);
  }
  return { min: lo, max: hi, step: (hi - lo) / AXIS_DIVISIONS };
}

/** Grid values of a range, bottom to top. */
export const axisSplits = ({ min, step }: AxisRange) =>
  Array.from({ length: AXIS_DIVISIONS + 1 }, (_, i) => clean(min + step * i));

/** Compact axis label: whole numbers when the step is whole, "12k" from 10 000 up. */
export function formatAxisValue(value: number, step: number): string {
  if (Math.abs(value) >= 10_000) return `${clean(value / 1000)}k`;
  return Number.isInteger(step) ? String(Math.round(value)) : String(clean(value));
}

/** Rounds away floating point noise ("0.30000000000000004" -> 0.3, "-0" -> 0). */
const clean = (n: number) => Number(n.toFixed(6)) + 0;
