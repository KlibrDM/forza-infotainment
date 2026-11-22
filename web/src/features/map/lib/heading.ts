/**
 * Returns an angle equivalent to `next` (mod 360) that is the closest to `prev`.
 * Keeps a continuously rotating CSS angle from spinning the long way round at the 0/360 wrap.
 */
export function unwrapAngle(prev: number, next: number): number {
  const delta = ((((next - prev) % 360) + 540) % 360) - 180;
  return prev + delta;
}
