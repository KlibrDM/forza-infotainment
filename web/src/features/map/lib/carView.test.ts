import { describe, expect, it } from "vitest";

import { CAR_ANCHOR_Y, PERSPECTIVE_PER_HEIGHT, projectToCarView, type CarView } from "@/features/map/lib/carView";

const view: CarView = { center: { x: 1000, y: 1000 }, scale: 1, headingDeg: 0, width: 800, height: 600 };
const anchor = { x: 400, y: 600 * CAR_ANCHOR_Y };

describe("projectToCarView", () => {
  it("puts the car (the map's centre) at the anchor point", () => {
    const p = projectToCarView(view.center, view)!;
    expect(p.x).toBeCloseTo(anchor.x);
    expect(p.y).toBeCloseTo(anchor.y);
  });

  it("shows what is ahead higher up and closer together, and what is behind lower and spread out", () => {
    const ahead = projectToCarView({ x: 1000, y: 900 }, view)!;
    const behind = projectToCarView({ x: 1000, y: 1100 }, view)!;
    expect(ahead.x).toBeCloseTo(anchor.x);
    expect(ahead.y).toBeLessThan(anchor.y);
    expect(behind.y).toBeGreaterThan(anchor.y);
    // Perspective: 100 px ahead looks shorter than 100 px behind.
    expect(anchor.y - ahead.y).toBeLessThan(behind.y - anchor.y);
    // Without perspective it would be 100 · cos 45°.
    expect(anchor.y - ahead.y).toBeLessThan(100 * Math.SQRT1_2);
  });

  it("turns the map by -heading: heading east puts east straight ahead", () => {
    const east = projectToCarView({ x: 1100, y: 1000 }, { ...view, headingDeg: 90 })!;
    expect(east.x).toBeCloseTo(anchor.x);
    expect(east.y).toBeLessThan(anchor.y);
    const north = projectToCarView({ x: 1000, y: 900 }, { ...view, headingDeg: 90 })!;
    expect(north.x).toBeLessThan(anchor.x);
  });

  it("scales offsets with the zoom", () => {
    const near = projectToCarView({ x: 1010, y: 1000 }, { ...view, scale: 4 })!;
    expect(near.x - anchor.x).toBeCloseTo(40);
  });

  it("hides points behind the camera", () => {
    const perspective = PERSPECTIVE_PER_HEIGHT * view.height;
    // Far behind the car the tilted map comes past the viewer.
    expect(projectToCarView({ x: 1000, y: 1000 + perspective * 2 }, view)).toBeNull();
  });
});
