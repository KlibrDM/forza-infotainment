import { describe, expect, it } from "vitest";

import {
  EDGE_PX,
  KNOB_PX,
  MAX_SLOT_SPAN_PX,
  MIN_SLOT_SPAN_PX,
  selectorLayout,
} from "@/features/gearbox/lib/selectorLayout";

const span = (available: number) => {
  const { knobTop } = selectorLayout(available);
  return knobTop.reverse - knobTop.drive;
};

describe("selectorLayout", () => {
  it("uses the full span on tall screens", () => {
    expect(span(712)).toBe(MAX_SLOT_SPAN_PX); // 1366x800 desktop/tablet
    expect(selectorLayout(712).trackPx).toBe(2 * EDGE_PX + MAX_SLOT_SPAN_PX + KNOB_PX);
  });

  it("shrinks to fit shorter screens", () => {
    const available = 302; // phone in landscape, 390 px tall
    expect(span(available)).toBe(available - 2 * EDGE_PX - KNOB_PX);
    expect(selectorLayout(available).trackPx).toBe(available);
  });

  it("never goes below the minimum span", () => {
    expect(span(150)).toBe(MIN_SLOT_SPAN_PX);
    expect(span(0)).toBe(MIN_SLOT_SPAN_PX);
    expect(span(Number.NaN)).toBe(MIN_SLOT_SPAN_PX);
  });

  it("puts neutral halfway between the slots", () => {
    const { knobTop } = selectorLayout(712);
    expect(knobTop.neutral - knobTop.drive).toBe(knobTop.reverse - knobTop.neutral);
  });
});
