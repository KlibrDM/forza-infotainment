/**
 * Visual steering lock of the front wheels in the car illustration, in degrees: the full lock when standing still.
 * Forza only reports the input (-1..1), not the real wheel angle, so this is a display choice.
 */
export const MAX_WHEEL_ANGLE_DEG = 30;

/** The lock the drawing approaches at very high speed, in degrees. */
export const MIN_WHEEL_ANGLE_DEG = 6;

/** Speed at which the lock has dropped halfway from the maximum toward the minimum, in km/h. */
export const HALF_LOCK_SPEED_KMH = 40;

/**
 * The drawn lock at a speed: a full turn of the wheel shows less of a turn the faster the car goes, like a car's
 * real wheels (a little input at speed is a big change of direction). Falls smoothly, with no kink:
 * 30° standing still, 18° at 40 km/h, about 13° at 100 km/h and 10° at 200 km/h.
 */
export function wheelLock(speedKmh: number | undefined): number {
  const v = speedKmh === undefined || !Number.isFinite(speedKmh) ? 0 : Math.abs(speedKmh);
  const share = HALF_LOCK_SPEED_KMH / (HALF_LOCK_SPEED_KMH + v); // 1 standing still, 1/2 at the half-lock speed
  return MIN_WHEEL_ANGLE_DEG + (MAX_WHEEL_ANGLE_DEG - MIN_WHEEL_ANGLE_DEG) * share;
}

/**
 * Steering input (-1 full left .. 1 full right) to a front-wheel rotation in degrees (clockwise = right), turning
 * less at higher speed (`wheelLock`).
 */
export function frontWheelAngle(steer: number | undefined, speedKmh?: number): number {
  if (steer === undefined || !Number.isFinite(steer)) return 0;
  return Math.max(-1, Math.min(1, steer)) * wheelLock(speedKmh);
}
