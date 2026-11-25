/** Volume change per press of the dock's volume buttons (0..1 scale). */
export const VOLUME_STEP = 0.05;

/**
 * Volume after one button press: steps from the audible level (0 while muted), snaps to the step grid
 * so repeated presses land on round values, and clamps to 0..1.
 */
export function stepVolume(volume: number, muted: boolean, direction: 1 | -1, step = VOLUME_STEP): number {
  const from = muted ? 0 : volume;
  const steps = Math.round(from / step) + direction;
  return Math.min(1, Math.max(0, Math.round(steps * step * 100) / 100));
}
