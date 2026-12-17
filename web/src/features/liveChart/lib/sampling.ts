/** Chart update rates on offer (samples and redraws per second). */
export const CHART_RATES = [60, 30, 20] as const;
export type ChartRate = (typeof CHART_RATES)[number];

/** How early (share of the interval) a sample may come and still count for its slot. */
const TOLERANCE = 0.5;

/**
 * Lets samples through at a steady rate. Packets reach the store with jitter (network, host, display frames), so
 * "time since the last sample" would drop every packet that comes a little early: at 60 Hz that loses a quarter of
 * them. Instead samples are due on a fixed schedule; one may come up to half an interval early, and the schedule
 * still advances by a whole interval per sample, so the average never exceeds the rate. After a pause the schedule
 * restarts instead of catching up.
 */
export class SampleGate {
  private next = Number.NEGATIVE_INFINITY;

  /** True (and the slot is taken) when a sample at `nowMs` is due for the given rate. */
  take(nowMs: number, rate: ChartRate): boolean {
    const interval = 1000 / rate;
    if (nowMs < this.next - interval * TOLERANCE) return false;
    this.next = nowMs - this.next > interval ? nowMs + interval : this.next + interval;
    return true;
  }
}
