import { describe, expect, it } from "vitest";

import { MAX_FAILED_UPSHIFTS, TopGearTracker } from "@/features/gearbox/lib/topGear";

const failTimes = (t: TopGearTracker, gear: number, times: number) => {
  for (let i = 0; i < times; i += 1) t.upshiftFailed(gear);
};

describe("TopGearTracker", () => {
  it("learns the top gear only after enough failures in a row from one gear", () => {
    const t = new TopGearTracker();
    t.observe(1, 6);
    failTimes(t, 6, MAX_FAILED_UPSHIFTS - 1);
    expect(t.canUpshiftFrom(6)).toBe(true);
    t.upshiftFailed(6);
    expect(t.topGear).toBe(6);
    expect(t.canUpshiftFrom(6)).toBe(false);
    expect(t.canUpshiftFrom(5)).toBe(true);
  });

  it("restarts the count after a success or a failure from another gear", () => {
    const t = new TopGearTracker();
    t.observe(1, 4);
    failTimes(t, 4, MAX_FAILED_UPSHIFTS - 1);
    t.upshiftSucceeded(4);
    failTimes(t, 4, MAX_FAILED_UPSHIFTS - 1);
    t.upshiftFailed(5);
    failTimes(t, 4, MAX_FAILED_UPSHIFTS - 1);
    expect(t.topGear).toBeNull();
  });

  it("forgets the top gear when a higher forward gear shows up, but not for neutral", () => {
    const t = new TopGearTracker();
    t.observe(1, 6);
    failTimes(t, 6, MAX_FAILED_UPSHIFTS);
    t.observe(1, 11); // neutral
    expect(t.topGear).toBe(6);
    t.observe(1, 7);
    expect(t.topGear).toBeNull();
  });

  it("forgets the top gear when the car changes", () => {
    const t = new TopGearTracker();
    t.observe(1, 6);
    failTimes(t, 6, MAX_FAILED_UPSHIFTS);
    t.observe(2, 6);
    expect(t.topGear).toBeNull();
  });
});
