import { describe, expect, it } from "vitest";

import { classFromPi } from "@/features/vehicle/lib/carClass";

describe("classFromPi", () => {
  it("maps PI to the Forza Horizon 6 classes", () => {
    const cases: [number, string][] = [
      [100, "D"],
      [400, "D"],
      [401, "C"],
      [500, "C"],
      [501, "B"],
      [600, "B"],
      [601, "A"],
      [700, "A"],
      [701, "S1"],
      [800, "S1"],
      [801, "S2"],
      [900, "S2"],
      [901, "R"],
      [998, "R"],
      [999, "X"],
    ];
    for (const [pi, cls] of cases) expect(classFromPi(pi), `PI ${pi}`).toBe(cls);
  });

  it("has no class outside the PI range", () => {
    expect(classFromPi(0)).toBeUndefined();
    expect(classFromPi(-1)).toBeUndefined();
    expect(classFromPi(1000)).toBeUndefined();
  });
});
