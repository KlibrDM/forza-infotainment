import { describe, expect, it } from "vitest";

import { unwrapAngle } from "./heading";

describe("unwrapAngle", () => {
  it("keeps small changes as they are", () => {
    expect(unwrapAngle(10, 20)).toBe(20);
    expect(unwrapAngle(20, 10)).toBe(10);
  });

  it("takes the short way across the 360 boundary", () => {
    expect(unwrapAngle(350, 10)).toBe(370);
    expect(unwrapAngle(10, 350)).toBe(-10);
  });

  it("stays continuous over repeated wraps", () => {
    let angle = 0;
    for (let deg = 0; deg <= 720; deg += 30) angle = unwrapAngle(angle, deg % 360);
    expect(angle).toBe(720);
  });
});
