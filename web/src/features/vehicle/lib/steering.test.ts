import { describe, expect, it } from "vitest";

import { MAX_WHEEL_ANGLE_DEG, frontWheelAngle } from "@/features/vehicle/lib/steering";

describe("frontWheelAngle", () => {
  it("is straight with no input", () => {
    expect(frontWheelAngle(undefined)).toBe(0);
    expect(frontWheelAngle(0)).toBe(0);
    expect(frontWheelAngle(Number.NaN)).toBe(0);
  });

  it("scales linearly and clamps to the maximum lock", () => {
    expect(frontWheelAngle(0.5)).toBe(MAX_WHEEL_ANGLE_DEG / 2);
    expect(frontWheelAngle(-1)).toBe(-MAX_WHEEL_ANGLE_DEG);
    expect(frontWheelAngle(3)).toBe(MAX_WHEEL_ANGLE_DEG);
    expect(frontWheelAngle(-3)).toBe(-MAX_WHEEL_ANGLE_DEG);
  });
});
