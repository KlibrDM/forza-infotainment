import { describe, expect, it } from "vitest";

import {
  boostFromPsi,
  boostLabel,
  formatDate,
  formatLapTime,
  formatRouteDistance,
  mpsToKmh,
  nonNegative,
  powerFromKw,
  powerLabel,
  speedFromKmh,
  torqueFromNm,
  torqueLabel,
} from "@/lib/format";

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

describe("engine units", () => {
  it("converts power from kW", () => {
    expect(powerFromKw(100, "kw")).toBe(100);
    expect(powerFromKw(100, "hp")).toBeCloseTo(134.1, 1);
    expect(powerFromKw(100, "ps")).toBeCloseTo(136.0, 1);
    expect(powerLabel("ps")).toBe("PS");
  });

  it("converts torque from Nm", () => {
    expect(torqueFromNm(100, "nm")).toBe(100);
    expect(torqueFromNm(100, "lbft")).toBeCloseTo(73.76, 2);
    expect(torqueFromNm(100, "kgm")).toBeCloseTo(10.2, 1);
    expect(torqueLabel("lbft")).toBe("lb-ft");
  });

  it("converts boost from psi", () => {
    expect(boostFromPsi(14.5, "psi")).toBe(14.5);
    expect(boostFromPsi(14.5038, "bar")).toBeCloseTo(1, 3);
    expect(boostFromPsi(14.5038, "kpa")).toBeCloseTo(100, 1);
    expect(boostLabel("kpa")).toBe("kPa");
  });
});

describe("formatRouteDistance", () => {
  it("uses metres below 1 km and km above", () => {
    expect(formatRouteDistance(0, "kmh")).toBe("0 m");
    expect(formatRouteDistance(456, "kmh")).toBe("460 m");
    expect(formatRouteDistance(1000, "kmh")).toBe("1.0 km");
    expect(formatRouteDistance(12_345, "kmh")).toBe("12.3 km");
  });

  it("uses feet below 0.1 mi and miles above", () => {
    expect(formatRouteDistance(100, "mph")).toBe("350 ft");
    expect(formatRouteDistance(1609.344 * 2.25, "mph")).toBe("2.3 mi");
  });
});
