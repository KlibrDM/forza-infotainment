/**
 * Traction check for upshifts: never shift up while a wheel spins faster than the car moves
 * (drifting, burnouts, wheelspin), because the shift would cut power mid-slide.
 *
 * Forza reports wheel rotation in rad/s and car speed in m/s, so comparing them needs each
 * wheel's rolling radius. Telemetry has no tyre size, so `WheelRadiusEstimator` learns it per
 * wheel while the car rolls straight with grip. Until it has, the check falls back to comparing
 * the wheels with each other (the slowest wheel stands in for the car's speed).
 */

/** Car speed must be at least this fraction of the fastest wheel's surface speed. */
export const MIN_TRACTION_RATIO = 0.9;

/** Radius samples are taken only at a steady speed, in a straight line, with every tyre gripping. */
export const RADIUS_SAMPLE_MIN_SPEED_MS = 8;
export const RADIUS_SAMPLE_MAX_YAW_RATE = 0.05; // rad/s
export const RADIUS_SAMPLE_MAX_SLIP = 0.2; // Forza's normalised slip ratio: |x| > 1 means lost grip
/** Plausible rolling radii (m); anything else is a glitch (airborne, respawn...). */
export const RADIUS_MIN_M = 0.2;
export const RADIUS_MAX_M = 0.6;
const RADIUS_SMOOTHING = 0.05;

export type WheelSample = {
  carOrdinal: number;
  /** m/s */
  speed: number;
  /** rad/s, about the car's vertical axis */
  yawRate: number;
  /** rad/s per wheel (FL, FR, RL, RR) */
  wheelSpeeds: readonly number[];
  slipRatios: readonly number[];
};

/** Per-wheel radius measured from one sample, or null if the sample isn't trustworthy. */
export function radiusSamples(sample: WheelSample): number[] | null {
  const { speed, yawRate, wheelSpeeds, slipRatios } = sample;
  if (!(speed >= RADIUS_SAMPLE_MIN_SPEED_MS) || !(Math.abs(yawRate) <= RADIUS_SAMPLE_MAX_YAW_RATE)) return null;
  if (wheelSpeeds.length === 0 || slipRatios.length !== wheelSpeeds.length) return null;
  if (!slipRatios.every((s) => Math.abs(s) <= RADIUS_SAMPLE_MAX_SLIP)) return null;
  const radii = wheelSpeeds.map((w) => speed / Math.abs(w));
  return radii.every((r) => r >= RADIUS_MIN_M && r <= RADIUS_MAX_M) ? radii : null;
}

/** Learns each wheel's rolling radius for the current car; forgets it when the car changes. */
export class WheelRadiusEstimator {
  private carOrdinal: number | null = null;
  private learned: number[] | null = null;

  /** Learned radii (m) per wheel, or null until the first good sample. */
  get radii(): readonly number[] | null {
    return this.learned;
  }

  update(sample: WheelSample): void {
    if (sample.carOrdinal !== this.carOrdinal) {
      this.carOrdinal = sample.carOrdinal;
      this.learned = null;
    }
    const radii = radiusSamples(sample);
    if (!radii) return;
    const prev = this.learned;
    this.learned =
      prev && prev.length === radii.length ? prev.map((r, i) => r + RADIUS_SMOOTHING * (radii[i] - r)) : radii;
  }

  reset(): void {
    this.carOrdinal = null;
    this.learned = null;
  }
}

/**
 * True when the car's speed is at least 90 % of the fastest wheel's speed.
 * With `radii`, each wheel's surface speed is rad/s × radius; without, the slowest wheel is the reference.
 */
export function hasTraction(speed: number, wheelSpeeds: readonly number[], radii: readonly number[] | null): boolean {
  const spins = wheelSpeeds.map((w) => Math.abs(w));
  if (spins.length === 0 || !spins.every(Number.isFinite) || !Number.isFinite(speed)) return false;

  if (radii && radii.length === spins.length) {
    const fastest = Math.max(...spins.map((w, i) => w * radii[i]));
    return speed >= MIN_TRACTION_RATIO * fastest;
  }
  const fastest = Math.max(...spins);
  if (fastest === 0) return true; // no wheel is turning, so none is spinning up
  return Math.min(...spins) >= MIN_TRACTION_RATIO * fastest;
}
