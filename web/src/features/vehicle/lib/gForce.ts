import { toG } from "@/features/stats/lib/units";

/** The meter's circles, in g, inner to outer. The dot stops at the last one; the numbers don't. */
export const G_RINGS = [0.5, 1, 1.5, 2] as const;

export const MAX_RING_G = G_RINGS[G_RINGS.length - 1];

/** A point on the meter in g, in screen directions: x right, y down. */
export type GPoint = { x: number; y: number };

/**
 * Where the car's acceleration (m/s², Forza's local frame: X right, Z forward) goes on the meter: the way the driver
 * is pushed, so the opposite of the acceleration. Accelerating is down, braking up, a right turn left and a left
 * turn right. Undefined without (valid) data.
 */
export function gPoint(accelerationX: number | undefined, accelerationZ: number | undefined): GPoint | undefined {
  const lateral = toG(accelerationX);
  const longitudinal = toG(accelerationZ);
  return lateral === undefined || longitudinal === undefined ? undefined : { x: -lateral, y: longitudinal };
}

/** The g-force toward each side of the meter; the side facing away from the force is 0. */
export function gBySide({ x, y }: GPoint) {
  return { top: Math.max(0, -y), right: Math.max(0, x), bottom: Math.max(0, y), left: Math.max(0, -x) };
}

/** Keeps the point inside the outer circle, in the same direction. */
export function clampToRings({ x, y }: GPoint): GPoint {
  const total = Math.hypot(x, y);
  const scale = total > MAX_RING_G ? MAX_RING_G / total : 1;
  return { x: x * scale, y: y * scale };
}
