/**
 * Visual steering lock of the front wheels in the car illustration, in degrees.
 * Forza only reports the input (-1..1), not the real wheel angle, so this is a display choice.
 */
export const MAX_WHEEL_ANGLE_DEG = 30;

/** Steering input (-1 full left .. 1 full right) to a front-wheel rotation in degrees (clockwise = right). */
export function frontWheelAngle(steer: number | undefined): number {
  if (steer === undefined || !Number.isFinite(steer)) return 0;
  return Math.max(-1, Math.min(1, steer)) * MAX_WHEEL_ANGLE_DEG;
}
