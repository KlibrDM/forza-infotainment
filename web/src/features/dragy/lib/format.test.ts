import { describe, expect, it } from "vitest";

import { formatSeconds, formatSpeedMps, targetHint, targetLabel } from "@/features/dragy/lib/format";

describe("formatSeconds", () => {
  it("shows a run's time and its stored (3 decimal) value the same", () => {
    expect(formatSeconds(10.5047)).toBe("10.51");
    expect(formatSeconds(10.505)).toBe("10.51");
    expect(formatSeconds(3.2)).toBe("3.20");
    expect(formatSeconds(null)).toBe("--");
    expect(formatSeconds(Number.NaN)).toBe("--");
  });
});

describe("labels", () => {
  it("keeps the mph targets and converts the label for km/h", () => {
    expect(targetLabel("zeroSixty", "mph")).toBe("0 - 60 mph");
    expect(targetLabel("zeroSixty", "kmh")).toBe("0 - 97 km/h");
    expect(targetLabel("zeroHundred", "kmh")).toBe("0 - 161 km/h");
    expect(targetLabel("quarterMile", "kmh")).toBe("Quarter mile");
  });

  it("explains converted targets in km/h only", () => {
    expect(targetHint("zeroSixty", "kmh")).toBe("0 - 60 mph");
    expect(targetHint("zeroHundred", "kmh")).toBe("0 - 100 mph");
    expect(targetHint("quarterMile", "kmh")).toBe("402 m");
    expect(targetHint("topSpeed", "kmh")).toBeUndefined();
    expect(targetHint("zeroSixty", "mph")).toBeUndefined();
    expect(targetHint("quarterMile", "mph")).toBeUndefined();
  });

  it("formats speeds in the chosen unit", () => {
    expect(formatSpeedMps(44.704, "mph")).toBe("100");
    expect(formatSpeedMps(44.704, "kmh")).toBe("161");
  });
});
