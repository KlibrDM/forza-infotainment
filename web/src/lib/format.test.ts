import { describe, expect, it } from "vitest";

import { formatDate, formatLapTime, mpsToKmh, nonNegative, speedFromKmh } from "@/lib/format";

describe("formatDate", () => {
  it("formats ISO timestamps as a calendar date", () => {
    expect(formatDate("2026-12-03T12:00:00+00:00")).toBe("3 Dec 2026");
  });

  it("returns a placeholder for missing or invalid values", () => {
    expect(formatDate(null)).toBe("--");
    expect(formatDate(undefined)).toBe("--");
    expect(formatDate("not a date")).toBe("--");
  });
});

describe("mpsToKmh", () => {
  it("converts m/s to km/h and composes with the unit setting", () => {
    expect(mpsToKmh(100)).toBeCloseTo(360);
    expect(speedFromKmh(mpsToKmh(100), "mph")).toBeCloseTo(223.69, 1);
  });
});

describe("formatLapTime", () => {
  it("prints whole milliseconds even for float telemetry values", () => {
    expect(formatLapTime(14.50040000000001)).toBe("0:14.500");
    expect(formatLapTime(83.9996)).toBe("1:24.000");
    expect(formatLapTime(3725.4)).toBe("1:02:05");
  });

  it("returns a placeholder for missing or non-positive times", () => {
    expect(formatLapTime(undefined)).toBe("--:--.---");
    expect(formatLapTime(0)).toBe("--:--.---");
    expect(formatLapTime(Number.NaN)).toBe("--:--.---");
  });
});

describe("nonNegative", () => {
  it("clamps negative values to 0 and keeps missing data missing", () => {
    expect(nonNegative(-12.5)).toBe(0);
    expect(nonNegative(0)).toBe(0);
    expect(nonNegative(310.4)).toBe(310.4);
    expect(nonNegative(undefined)).toBeUndefined();
    expect(nonNegative(Number.NaN)).toBeUndefined();
  });
});
