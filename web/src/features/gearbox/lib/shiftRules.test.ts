import { describe, expect, it } from "vitest";

import {
  DYNAMIC_SPORT_EXIT_HOLD_MS,
  DynamicLatch,
  rpmShiftDirection,
  shiftPoints,
  usesSportPoints,
} from "@/features/gearbox/lib/shiftRules";

const MAX = 8000;

/** Shift points rounded to whole RPM, as [up, down]. */
const points = (sporty: boolean, maxRpm: number, gear = 3) => {
  const { upshiftRpm, downshiftRpm } = shiftPoints(sporty, maxRpm, gear);
  return [Math.round(upshiftRpm), Math.round(downshiftRpm)];
};

describe("shiftPoints: relaxed", () => {
  it("uses 3800 / 2000 on normal engines", () => {
    expect(points(false, MAX)).toEqual([3800, 2000]);
    expect(points(false, 10_000)).toEqual([3800, 2000]);
    expect(points(false, 6100)).toEqual([3800, 2000]); // 0.75 x 5100 = 3825 -> capped
  });

  it("scales to 75 % of the sport upshift point on low-revving engines", () => {
    expect(points(false, 6000)).toEqual([3750, 1988]);
    expect(points(false, 5000)).toEqual([3000, 1590]);
    expect(points(false, 4500)).toEqual([2625, 1391]);
    expect(points(false, 4000)).toEqual([2250, 1193]);
  });

  it("always shifts up before Sport, and keeps the same gap to its downshift point", () => {
    for (let maxRpm = 3000; maxRpm <= 12_000; maxRpm += 250) {
      const relaxed = shiftPoints(false, maxRpm, 3);
      expect(relaxed.upshiftRpm).toBeLessThan(shiftPoints(true, maxRpm, 3).upshiftRpm);
      expect(relaxed.downshiftRpm).toBeLessThanOrEqual(relaxed.upshiftRpm * 0.53 + 1e-9);
    }
  });

  it("does not depend on the gear", () => {
    expect(points(false, MAX, 2)).toEqual(points(false, MAX, 5));
  });
});

describe("shiftPoints: sport", () => {
  it("shifts up 15 % below the maximum RPM, but at least 1000 RPM below", () => {
    expect(points(true, MAX)).toEqual([6800, 4420]); // 15 % = 1200
    expect(points(true, 10_000)).toEqual([8500, 5525]); // 15 % = 1500
    expect(points(true, 6000)).toEqual([5000, 3250]); // 15 % = 900 -> 1000
  });

  it("shifts down at 65 % of its upshift point, 55 % in second gear", () => {
    for (const maxRpm of [4500, 6500, 8000, 9500]) {
      for (const gear of [1, 3, 4, 10]) {
        const { upshiftRpm, downshiftRpm } = shiftPoints(true, maxRpm, gear);
        expect(downshiftRpm).toBeCloseTo(upshiftRpm * 0.65);
      }
      const second = shiftPoints(true, maxRpm, 2);
      expect(second.downshiftRpm).toBeCloseTo(second.upshiftRpm * 0.55);
    }
    expect(points(true, MAX, 2)).toEqual([6800, 3740]);
  });
});

describe("usesSportPoints", () => {
  it("Comfort is always relaxed, Sport always sporty, Dynamic follows its latch", () => {
    expect(usesSportPoints("comfort", true)).toBe(false);
    expect(usesSportPoints("sport", false)).toBe(true);
    expect(usesSportPoints("dynamic", false)).toBe(false);
    expect(usesSportPoints("dynamic", true)).toBe(true);
  });
});

describe("rpmShiftDirection", () => {
  it("shifts at the thresholds (inclusive)", () => {
    expect(rpmShiftDirection(false, 3800, MAX, 3)).toBe("up");
    expect(rpmShiftDirection(false, 3799, MAX, 3)).toBeNull();
    expect(rpmShiftDirection(false, 2000, MAX, 3)).toBe("down");
    expect(rpmShiftDirection(false, 2001, MAX, 3)).toBeNull();
    expect(rpmShiftDirection(true, 6799, MAX, 3)).toBeNull();
    expect(rpmShiftDirection(true, 6800, MAX, 3)).toBe("up");
    expect(rpmShiftDirection(true, 4420, MAX, 3)).toBe("down");
    expect(rpmShiftDirection(true, 4421, MAX, 3)).toBeNull();
  });

  it("keeps 2nd gear down to 55 % of the sport upshift point", () => {
    // 6800 x 0.65 = 4420 would send 2nd back to 1st; in 2nd the limit is 6800 x 0.55 = 3740.
    expect(rpmShiftDirection(true, 4200, MAX, 2)).toBeNull();
    expect(rpmShiftDirection(true, 3740, MAX, 2)).toBe("down");
    expect(rpmShiftDirection(true, 4200, MAX, 3)).toBe("down");
  });
});

describe("DynamicLatch", () => {
  it("starts relaxed and turns sporty only above 80 % throttle", () => {
    const latch = new DynamicLatch();
    expect(latch.sporty).toBe(false);
    expect(latch.update(0.5, 0)).toBe(false);
    expect(latch.update(0.8, 10)).toBe(false);
    expect(latch.update(0.81, 20)).toBe(true);
  });

  it("keeps its state anywhere between 45 % and 80 %", () => {
    const latch = new DynamicLatch();
    for (const t of [0.45, 0.5, 0.6, 0.79, 0.55]) expect(latch.update(t, 0)).toBe(false);
    latch.update(0.9, 0);
    for (const [i, t] of [0.45, 0.5, 0.6, 0.79, 0.55].entries()) expect(latch.update(t, 10_000 * (i + 1))).toBe(true);
  });

  it("relaxes only after 2 s continuously below 45 %", () => {
    const latch = new DynamicLatch();
    latch.update(1, 0);
    expect(latch.update(0, 100)).toBe(true); // lift-off: keeps sporty
    expect(latch.update(0.1, 100 + DYNAMIC_SPORT_EXIT_HOLD_MS - 1)).toBe(true);
    expect(latch.update(0.1, 100 + DYNAMIC_SPORT_EXIT_HOLD_MS)).toBe(false);
  });

  it("restarts the 2 s count when throttle rises to 45 % or more", () => {
    const latch = new DynamicLatch();
    latch.update(1, 0);
    latch.update(0, 100);
    latch.update(0.5, 1500); // back on the throttle: count restarts
    expect(latch.update(0, 1600)).toBe(true);
    expect(latch.update(0, 2200)).toBe(true); // 2.1 s since the first lift, 0.6 s since the second
    expect(latch.update(0, 1600 + DYNAMIC_SPORT_EXIT_HOLD_MS)).toBe(false);
  });

  it("kicks back to sporty immediately", () => {
    const latch = new DynamicLatch();
    latch.update(1, 0);
    latch.update(0, 10);
    latch.update(0, 5000);
    expect(latch.sporty).toBe(false);
    expect(latch.update(0.9, 5010)).toBe(true);
  });
});
