import { describe, expect, it } from "vitest";

import { G } from "@/features/stats/lib/units";
import { MAX_RING_G, clampToRings, gBySide, gPoint } from "@/features/vehicle/lib/gForce";

describe("gPoint", () => {
  it("is unknown without valid data", () => {
    expect(gPoint(undefined, undefined)).toBeUndefined();
    expect(gPoint(0, Number.NaN)).toBeUndefined();
  });

  it("points down when accelerating and up when braking", () => {
    expect(gPoint(0, G)?.y).toBeCloseTo(1);
    expect(gPoint(0, -G)?.y).toBeCloseTo(-1);
  });

  it("points to the outside of a turn", () => {
    expect(gPoint(G, 0)?.x).toBeCloseTo(-1); // right turn
    expect(gPoint(-G, 0)?.x).toBeCloseTo(1); // left turn
  });
});

describe("gBySide", () => {
  it("gives each side only the force toward it", () => {
    const sides = gBySide({ x: 0.4, y: -1.2 });
    expect(sides.top).toBeCloseTo(1.2);
    expect(sides.right).toBeCloseTo(0.4);
    expect(sides.bottom).toBeCloseTo(0);
    expect(sides.left).toBeCloseTo(0);
  });

  it("is not limited to the outer circle", () => {
    expect(gBySide({ x: -3.5, y: 2.7 })).toMatchObject({ left: 3.5, bottom: 2.7 });
  });
});

describe("clampToRings", () => {
  it("leaves points inside the outer circle alone", () => {
    expect(clampToRings({ x: 0.3, y: -1.1 })).toEqual({ x: 0.3, y: -1.1 });
  });

  it("stops at the outer circle, in the same direction", () => {
    const p = clampToRings({ x: 3, y: -4 });
    expect(Math.hypot(p.x, p.y)).toBeCloseTo(MAX_RING_G);
    expect(p.x / p.y).toBeCloseTo(3 / -4);
  });

  it("limits the combined force, not each axis", () => {
    const p = clampToRings({ x: 1.8, y: 1.8 });
    expect(Math.hypot(p.x, p.y)).toBeCloseTo(MAX_RING_G);
  });
});
