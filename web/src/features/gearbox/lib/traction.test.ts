import { describe, expect, it } from "vitest";

import { WheelRadiusEstimator, hasTraction, radiusSamples, type WheelSample } from "@/features/gearbox/lib/traction";

const R = 0.33;
const rolling = (speed: number, overrides: Partial<WheelSample> = {}): WheelSample => ({
  carOrdinal: 1,
  speed,
  yawRate: 0,
  wheelSpeeds: [speed / R, speed / R, speed / R, speed / R],
  slipRatios: [0, 0, 0, 0],
  ...overrides,
});

describe("hasTraction", () => {
  it("passes when the car rolls with its wheels", () => {
    expect(hasTraction(30, [30 / R, 30 / R, 30 / R, 30 / R], [R, R, R, R])).toBe(true);
  });

  it("uses the fastest wheel's surface speed with learned radii", () => {
    // Rear wheels spinning 12 % faster than the car: drifting.
    expect(hasTraction(30, [30 / R, 30 / R, 33.6 / R, 33.6 / R], [R, R, R, R])).toBe(false);
    // 10 % faster is exactly the limit (30 >= 0.9 x 33.33).
    expect(hasTraction(30, [30 / R, 30 / R, 33.3 / R, 33.3 / R], [R, R, R, R])).toBe(true);
  });

  it("compares wheels with each other until radii are learned", () => {
    expect(hasTraction(30, [100, 100, 100, 100], null)).toBe(true);
    expect(hasTraction(30, [100, 100, 115, 115], null)).toBe(false);
    expect(hasTraction(30, [0, 0, 0, 0], null)).toBe(true);
  });

  it("handles staggered tyres once radii are learned", () => {
    // Smaller fronts turn faster in pure rolling; the wheel-vs-wheel fallback would reject it.
    const wheels = [30 / 0.29, 30 / 0.29, 30 / 0.35, 30 / 0.35];
    expect(hasTraction(30, wheels, null)).toBe(false);
    expect(hasTraction(30, wheels, [0.29, 0.29, 0.35, 0.35])).toBe(true);
  });

  it("fails closed on missing or invalid data", () => {
    expect(hasTraction(30, [], null)).toBe(false);
    expect(hasTraction(30, [Number.NaN, 1, 1, 1], null)).toBe(false);
  });
});

describe("radiusSamples", () => {
  it("measures each wheel while rolling straight with grip", () => {
    radiusSamples(rolling(20))!.forEach((r) => expect(r).toBeCloseTo(R));
  });

  it("rejects slow, turning, slipping or implausible samples", () => {
    expect(radiusSamples(rolling(5))).toBeNull();
    expect(radiusSamples(rolling(20, { yawRate: 0.3 }))).toBeNull();
    expect(radiusSamples(rolling(20, { slipRatios: [0, 0, 0.5, 0.5] }))).toBeNull();
    expect(radiusSamples(rolling(20, { wheelSpeeds: [0, 60, 60, 60] }))).toBeNull();
  });
});

describe("WheelRadiusEstimator", () => {
  it("learns, smooths and forgets on car change", () => {
    const est = new WheelRadiusEstimator();
    expect(est.radii).toBeNull();
    est.update(rolling(20));
    est.radii!.forEach((r) => expect(r).toBeCloseTo(R));
    est.update(rolling(20, { wheelSpeeds: [50, 50, 50, 50] })); // sample says 0.4 m
    est.radii!.forEach((r) => {
      expect(r).toBeGreaterThan(R);
      expect(r).toBeLessThan(0.34);
    });
    est.update(rolling(20, { yawRate: 1 })); // ignored
    est.update({ ...rolling(20, { yawRate: 1 }), carOrdinal: 2 });
    expect(est.radii).toBeNull();
  });
});
