import type { GearSlot } from "@/features/gearbox/lib/gearChange";

export const KNOB_PX = 48;
export const CHEVRON_PX = 20;
export const CHEVRON_GAP_PX = 2;
/** Room above [D] and below [R] for the chevron that travels with the knob. */
export const EDGE_PX = CHEVRON_PX + CHEVRON_GAP_PX;
/** Distance between the [D] and [R] slots' top edges on tall screens (desktop, tablets). */
export const MAX_SLOT_SPAN_PX = 320;
/** Never closer than this: the centred knob and its chevrons still clear both slots. */
export const MIN_SLOT_SPAN_PX = 140;

export type SelectorLayout = {
  /** Height of the whole selector, chevron overhang included. */
  trackPx: number;
  /** Top of the knob in each slot, from the top of the track. */
  knobTop: Record<GearSlot, number>;
};

/**
 * Fits the selector into `availablePx` of rail height: [D] and [R] spread up to 320 px apart and move
 * closer on short screens (a phone in landscape), never below 140 px apart.
 */
export function selectorLayout(availablePx: number): SelectorLayout {
  const room = Math.floor(availablePx) - 2 * EDGE_PX - KNOB_PX;
  const span = Math.min(MAX_SLOT_SPAN_PX, Math.max(MIN_SLOT_SPAN_PX, Number.isFinite(room) ? room : 0));
  return {
    trackPx: 2 * EDGE_PX + span + KNOB_PX,
    knobTop: {
      drive: EDGE_PX,
      neutral: EDGE_PX + Math.round(span / 2),
      reverse: EDGE_PX + span,
    },
  };
}
