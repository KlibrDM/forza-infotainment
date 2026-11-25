import { describe, expect, it } from "vitest";

import { stepVolume } from "@/features/radio/lib/volume";

describe("stepVolume", () => {
  it("steps up and down by 5%", () => {
    expect(stepVolume(0.7, false, 1)).toBe(0.75);
    expect(stepVolume(0.7, false, -1)).toBe(0.65);
  });

  it("snaps off-grid values to the step grid", () => {
    expect(stepVolume(0.71, false, 1)).toBe(0.75);
    expect(stepVolume(0.69, false, -1)).toBe(0.65);
  });

  it("clamps to 0..1", () => {
    expect(stepVolume(1, false, 1)).toBe(1);
    expect(stepVolume(0, false, -1)).toBe(0);
  });

  it("starts from silence when muted", () => {
    expect(stepVolume(0.7, true, 1)).toBe(0.05);
    expect(stepVolume(0.7, true, -1)).toBe(0);
  });
});
