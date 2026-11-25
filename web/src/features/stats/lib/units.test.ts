import { describe, expect, it } from "vitest";

import { G, formatFixed, formatSigned, radToDeg, toG } from "@/features/stats/lib/units";

describe("stats units", () => {
  it("converts to g and degrees", () => {
    expect(toG(G)).toBe(1);
    expect(toG(undefined)).toBeUndefined();
    expect(radToDeg(Math.PI)).toBe(180);
    expect(radToDeg(Number.NaN)).toBeUndefined();
  });

  it("formats fixed and signed numbers", () => {
    expect(formatFixed(undefined, 1)).toBe("--");
    expect(formatFixed(-0.001, 2)).toBe("0.00");
    expect(formatFixed(1.234, 1)).toBe("1.2");
    expect(formatSigned(0.42, 2)).toBe("+0.42");
    expect(formatSigned(-1.1, 2)).toBe("-1.10");
    expect(formatSigned(0, 1)).toBe("0.0");
    expect(formatSigned(undefined, 1)).toBe("--");
  });
});
