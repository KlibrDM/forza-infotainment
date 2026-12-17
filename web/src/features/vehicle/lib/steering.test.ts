import { describe, expect, it } from "vitest";

import {
  HALF_LOCK_SPEED_KMH,
  MAX_WHEEL_ANGLE_DEG,
  MIN_WHEEL_ANGLE_DEG,
  frontWheelAngle,
  wheelLock,
} from "@/features/vehicle/lib/steering";

describe("frontWheelAngle", () => {
  it("is straight with no input", () => {
    expect(frontWheelAngle(undefined)).toBe(0);
    expect(frontWheelAngle(0)).toBe(0);
    expect(frontWheelAngle(Number.NaN)).toBe(0);
    expect(frontWheelAngle(0, 150)).toBe(0);
  });

  it("scales linearly and clamps to the maximum lock when standing still", () => {
    expect(frontWheelAngle(0.5)).toBe(MAX_WHEEL_ANGLE_DEG / 2);
    expect(frontWheelAngle(-1)).toBe(-MAX_WHEEL_ANGLE_DEG);
    expect(frontWheelAngle(3, 0)).toBe(MAX_WHEEL_ANGLE_DEG);
    expect(frontWheelAngle(-3, 0)).toBe(-MAX_WHEEL_ANGLE_DEG);
  });

  it("turns less at higher speed", () => {
    expect(frontWheelAngle(1, 100)).toBeLessThan(frontWheelAngle(1, 50));
    expect(frontWheelAngle(-1, 200)).toBeCloseTo(-wheelLock(200));
    expect(frontWheelAngle(0.5, 200)).toBeCloseTo(wheelLock(200) / 2);
  });
});

describe("wheelLock", () => {
  it("is the full lock standing still or without a speed", () => {
    expect(wheelLock(0)).toBe(MAX_WHEEL_ANGLE_DEG);
    expect(wheelLock(undefined)).toBe(MAX_WHEEL_ANGLE_DEG);
    expect(wheelLock(Number.NaN)).toBe(MAX_WHEEL_ANGLE_DEG);
  });

  it("is halfway to the minimum at the half-lock speed", () => {
    expect(wheelLock(HALF_LOCK_SPEED_KMH)).toBeCloseTo((MAX_WHEEL_ANGLE_DEG + MIN_WHEEL_ANGLE_DEG) / 2);
  });

  it("falls steadily with speed toward the minimum, never below it", () => {
    let previous = wheelLock(0);
    for (let v = 10; v <= 500; v += 10) {
      const lock = wheelLock(v);
      expect(lock).toBeLessThan(previous);
      expect(lock).toBeGreaterThan(MIN_WHEEL_ANGLE_DEG);
      previous = lock;
    }
    expect(wheelLock(200)).toBeCloseTo(10);
  });

  it("uses the speed's size, so reversing behaves the same", () => {
    expect(wheelLock(-30)).toBe(wheelLock(30));
  });
});
