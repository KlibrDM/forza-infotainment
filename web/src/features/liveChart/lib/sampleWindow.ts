/** Time frames the chart can show (seconds). */
export const TIME_FRAMES = [10, 20, 30] as const;
export type TimeFrame = (typeof TIME_FRAMES)[number];
/** Seconds of history kept: the longest time frame, so switching to it shows the past right away. */
export const HISTORY_S = Math.max(...TIME_FRAMES);
/** A longer pause between samples (game paused, connection lost) breaks the lines instead of joining them. */
export const GAP_S = 0.5;
/** Old samples are trimmed in batches, not one per sample. */
const TRIM_BATCH = 30;

/**
 * The last `HISTORY_S` seconds of samples as column arrays (time in seconds plus one column per series), the shape
 * uPlot draws from. Arrays are mutated in place, so the chart can keep references to `time` and `series`. A `null`
 * row marks a gap. Keeps a little more than that: the chart clips to its time frame (uPlot draws only the samples in
 * view).
 */
export class SampleWindow {
  readonly time: number[] = [];
  readonly series: (number | null)[][];

  constructor(seriesCount: number) {
    this.series = Array.from({ length: seriesCount }, () => []);
  }

  get length(): number {
    return this.time.length;
  }

  /** Time of the newest sample, or null when empty. */
  get last(): number | null {
    return this.time.length ? this.time[this.time.length - 1] : null;
  }

  push(t: number, values: readonly (number | null)[]): void {
    const last = this.last;
    if (last !== null && t <= last) return; // time only moves forward
    if (last !== null && t - last > GAP_S) this.append((last + t) / 2, null);
    this.append(t, values);
    this.trim(t);
  }

  clear(): void {
    this.time.length = 0;
    for (const column of this.series) column.length = 0;
  }

  private append(t: number, values: readonly (number | null)[] | null): void {
    this.time.push(t);
    this.series.forEach((column, i) => column.push(values ? (values[i] ?? null) : null));
  }

  private trim(now: number): void {
    const cutoff = now - HISTORY_S;
    // Keep one sample before the window so lines run to its left edge.
    let stale = 0;
    while (stale + 1 < this.time.length && this.time[stale + 1] < cutoff) stale++;
    if (stale < TRIM_BATCH) return;
    this.time.splice(0, stale);
    for (const column of this.series) column.splice(0, stale);
  }
}
