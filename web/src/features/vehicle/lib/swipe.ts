/** Share of the width a slow drag must cover to change the view. */
const DISTANCE_SHARE = 0.3;

/** A quick flick changes the view sooner: at least this far (px) and this fast (px/ms). */
const FLICK_MIN_PX = 24;
const FLICK_MIN_SPEED = 0.3;

/** How much of the finger's movement the views follow when there is nothing on that side. */
const END_RESISTANCE = 0.2;

/** How far the views move for a horizontal drag of `dx` px: with the finger, but only a little past the first and last. */
export function swipeOffset(dx: number, index: number, count: number, width: number): number {
  const pastEnd = dx > 0 ? index <= 0 : index >= count - 1;
  const offset = pastEnd ? dx * END_RESISTANCE : dx;
  return Math.max(-width, Math.min(width, offset));
}

/** The view to show after a drag of `dx` px (negative = to the left = next view) that took `ms`. */
export function swipeTarget(dx: number, ms: number, index: number, count: number, width: number): number {
  const distance = Math.abs(dx);
  const flick = distance >= FLICK_MIN_PX && distance / Math.max(1, ms) >= FLICK_MIN_SPEED;
  if (!flick && (width <= 0 || distance < width * DISTANCE_SHARE)) return index;
  return Math.max(0, Math.min(count - 1, index + (dx < 0 ? 1 : -1)));
}
