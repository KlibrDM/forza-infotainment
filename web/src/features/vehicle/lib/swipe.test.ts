import { describe, expect, it } from "vitest";

import { swipeOffset, swipeTarget } from "@/features/vehicle/lib/swipe";

const WIDTH = 300;

describe("swipeOffset", () => {
  it("follows the finger toward another view", () => {
    expect(swipeOffset(-80, 0, 2, WIDTH)).toBe(-80);
    expect(swipeOffset(80, 1, 2, WIDTH)).toBe(80);
  });

  it("resists past the first and last view", () => {
    expect(swipeOffset(100, 0, 2, WIDTH)).toBeLessThan(40);
    expect(swipeOffset(-100, 1, 2, WIDTH)).toBeGreaterThan(-40);
  });

  it("never moves more than one view", () => {
    expect(swipeOffset(-900, 0, 3, WIDTH)).toBe(-WIDTH);
  });
});

describe("swipeTarget", () => {
  it("goes to the next view on a swipe left and back on a swipe right", () => {
    expect(swipeTarget(-150, 2000, 0, 2, WIDTH)).toBe(1);
    expect(swipeTarget(150, 2000, 1, 2, WIDTH)).toBe(0);
  });

  it("stays after a short, slow drag", () => {
    expect(swipeTarget(-50, 2000, 0, 2, WIDTH)).toBe(0);
  });

  it("changes on a short, quick flick but not on a twitch", () => {
    expect(swipeTarget(-50, 80, 0, 2, WIDTH)).toBe(1);
    expect(swipeTarget(-10, 5, 0, 2, WIDTH)).toBe(0);
  });

  it("stays within the views", () => {
    expect(swipeTarget(200, 100, 0, 2, WIDTH)).toBe(0);
    expect(swipeTarget(-200, 100, 1, 2, WIDTH)).toBe(1);
  });
});
