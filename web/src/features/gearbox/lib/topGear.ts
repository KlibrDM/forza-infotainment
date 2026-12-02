/**
 * Forza doesn't report how many gears a car has, so the top gear is learned: when upshifts from the same gear keep
 * failing (the gear never changes), that gear is taken as the top one and no more upshifts are requested from it.
 */

/** Failed upshifts in a row, from the same gear, before that gear counts as the top gear. */
export const MAX_FAILED_UPSHIFTS = 3;

export class TopGearTracker {
  private carOrdinal: number | null = null;
  private failedFrom: number | null = null;
  private failures = 0;
  private learned: number | null = null;

  /** The learned top gear for the current car, or null while unknown. */
  get topGear(): number | null {
    return this.learned;
  }

  /** Feed every sample. A new car forgets what was learned; seeing a higher gear proves the limit wrong. */
  observe(carOrdinal: number, gear: number): void {
    if (carOrdinal !== this.carOrdinal) {
      this.reset();
      this.carOrdinal = carOrdinal;
    }
    // 11+ is neutral, not a higher gear.
    if (this.learned !== null && gear > this.learned && gear <= 10) this.learned = null;
  }

  /** An upshift from `fromGear` changed the gear. */
  upshiftSucceeded(fromGear: number): void {
    if (this.failedFrom === fromGear) {
      this.failedFrom = null;
      this.failures = 0;
    }
  }

  /** An upshift from `fromGear` timed out with the gear unchanged. */
  upshiftFailed(fromGear: number): void {
    if (this.failedFrom !== fromGear) {
      this.failedFrom = fromGear;
      this.failures = 0;
    }
    this.failures += 1;
    if (this.failures >= MAX_FAILED_UPSHIFTS) this.learned = fromGear;
  }

  /** Whether an upshift from `gear` may be requested. */
  canUpshiftFrom(gear: number): boolean {
    return this.learned === null || gear < this.learned;
  }

  reset(): void {
    this.carOrdinal = null;
    this.failedFrom = null;
    this.failures = 0;
    this.learned = null;
  }
}
