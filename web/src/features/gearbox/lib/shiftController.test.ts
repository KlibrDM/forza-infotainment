import { describe, expect, it } from "vitest";

import {
  MIN_SHIFT_INTERVAL_MS,
  SHIFT_CONFIRM_TIMEOUT_MS,
  ShiftController,
  decideShift,
  type ShiftSample,
} from "@/features/gearbox/lib/shiftController";
import { MAX_FAILED_UPSHIFTS } from "@/features/gearbox/lib/topGear";

const sample = (overrides: Partial<ShiftSample> = {}): ShiftSample => {
  const speed = overrides.speed ?? 20;
  return {
    isRaceOn: true,
    carOrdinal: 1,
    gear: 3,
    rpm: 3000,
    maxRpm: 8000,
    throttle: 0.3,
    speed,
    yawRate: 0,
    wheelSpeeds: [speed / 0.33, speed / 0.33, speed / 0.33, speed / 0.33],
    slipRatios: [0, 0, 0, 0],
    ...overrides,
  };
};

describe("decideShift", () => {
  it("follows the drive mode's RPM rules", () => {
    expect(decideShift(sample({ rpm: 3900 }), "comfort", null)).toBe("up");
    expect(decideShift(sample({ rpm: 3600 }), "comfort", null)).toBeNull();
    expect(decideShift(sample({ rpm: 1500 }), "comfort", null)).toBe("down");
    expect(decideShift(sample({ rpm: 3600 }), "sport", null)).toBe("down");
    expect(decideShift(sample({ rpm: 3000 }), "comfort", null)).toBeNull();
  });

  it("never shifts in reverse, neutral, menus or when stopped", () => {
    expect(decideShift(sample({ gear: 0, rpm: 5000 }), "comfort", null)).toBeNull(); // R
    expect(decideShift(sample({ gear: 11, rpm: 5000 }), "comfort", null)).toBeNull(); // N
    expect(decideShift(sample({ isRaceOn: false, rpm: 5000 }), "comfort", null)).toBeNull();
    expect(decideShift(sample({ speed: 0, rpm: 5000 }), "comfort", null)).toBeNull();
    expect(decideShift(sample({ speed: 0.2, rpm: 1000 }), "comfort", null)).toBeNull();
  });

  it("never downshifts from first or upshifts from tenth", () => {
    expect(decideShift(sample({ gear: 1, rpm: 1000 }), "comfort", null)).toBeNull();
    expect(decideShift(sample({ gear: 2, rpm: 1000 }), "comfort", null)).toBe("down");
    expect(decideShift(sample({ gear: 10, rpm: 7500 }), "sport", null)).toBeNull();
  });

  it("never upshifts while a wheel spins faster than the car", () => {
    const drifting = sample({ rpm: 7500, speed: 20, wheelSpeeds: [60, 60, 90, 90] });
    expect(decideShift(drifting, "sport", null)).toBeNull();
    expect(decideShift(drifting, "sport", [0.33, 0.33, 0.33, 0.33])).toBeNull();
    // Downshifts are not affected by the traction rule.
    expect(decideShift({ ...drifting, rpm: 3000 }, "sport", null)).toBe("down");
  });
});

describe("ShiftController", () => {
  it("waits at least the minimum interval and for the gear to change", () => {
    const c = new ShiftController();
    expect(c.update(sample({ rpm: 4000 }), "comfort", 0)).toBe("up");
    c.markShifted(3, "up", 0);

    // Gear not changed yet: no repeat request, even after the minimum interval.
    expect(c.update(sample({ rpm: 4000 }), "comfort", MIN_SHIFT_INTERVAL_MS + 50)).toBeNull();
    // Gear changed, but still inside the minimum interval.
    expect(c.update(sample({ gear: 4, rpm: 3800 }), "comfort", MIN_SHIFT_INTERVAL_MS - 1)).toBeNull();
    expect(c.update(sample({ gear: 4, rpm: 3800 }), "comfort", MIN_SHIFT_INTERVAL_MS)).toBe("up");
  });

  it("retries after the confirm timeout when the gear never changes", () => {
    const c = new ShiftController();
    c.markShifted(3, "up", 0);
    expect(c.update(sample({ rpm: 4000 }), "comfort", SHIFT_CONFIRM_TIMEOUT_MS - 1)).toBeNull();
    expect(c.update(sample({ rpm: 4000 }), "comfort", SHIFT_CONFIRM_TIMEOUT_MS)).toBe("up");
  });

  it("stops upshifting from a gear after repeated failed upshifts (top gear)", () => {
    const c = new ShiftController();
    const top = sample({ gear: 6, rpm: 4500 });
    let now = 0;
    let requests = 0;
    // The game never changes gear: requests stop after MAX_FAILED_UPSHIFTS attempts.
    for (; now < 20_000; now += 50) {
      if (c.update(top, "comfort", now) === "up") {
        c.markShifted(6, "up", now);
        requests += 1;
      }
    }
    expect(requests).toBe(MAX_FAILED_UPSHIFTS);
    expect(c.learnedTopGear).toBe(6);
    // Downshifts and lower gears are unaffected.
    expect(c.update(sample({ gear: 6, rpm: 1500 }), "comfort", (now += 50))).toBe("down");
    expect(c.update(sample({ gear: 5, rpm: 4500 }), "comfort", now + 50)).toBe("up");
  });

  it("forgets the learned top gear on a higher gear or a new car", () => {
    const c = new ShiftController();
    let now = 0;
    const learn = (gear: number) => {
      for (let i = 0; i < MAX_FAILED_UPSHIFTS; i += 1) {
        expect(c.update(sample({ gear, rpm: 4500 }), "comfort", now)).toBe("up");
        c.markShifted(gear, "up", now);
        now += SHIFT_CONFIRM_TIMEOUT_MS;
        c.update(sample({ gear, rpm: 3000 }), "comfort", now); // times out, gear unchanged
      }
      expect(c.learnedTopGear).toBe(gear);
    };

    learn(4); // e.g. key presses missed while the game was unfocused
    c.update(sample({ gear: 5, rpm: 3000 }), "comfort", (now += 50)); // driver shifted up by hand
    expect(c.learnedTopGear).toBeNull();

    learn(5);
    c.update(sample({ gear: 5, rpm: 3000, carOrdinal: 2 }), "comfort", now + 50);
    expect(c.learnedTopGear).toBeNull();
  });

  it("does not learn a top gear when the upshift goes through", () => {
    const c = new ShiftController();
    let now = 0;
    for (let i = 0; i < MAX_FAILED_UPSHIFTS + 2; i += 1) {
      expect(c.update(sample({ gear: 3, rpm: 4500 }), "comfort", now)).toBe("up");
      c.markShifted(3, "up", now);
      now += 100;
      c.update(sample({ gear: 4, rpm: 3000 }), "comfort", now); // shift landed
      c.update(sample({ gear: 3, rpm: 3000 }), "comfort", (now += 500)); // driver back in 3rd
    }
    expect(c.learnedTopGear).toBeNull();
  });

  it("does not count requests that were never sent", () => {
    const c = new ShiftController();
    expect(c.update(sample({ rpm: 4000 }), "comfort", 0)).toBe("up");
    expect(c.update(sample({ rpm: 4000 }), "comfort", 16)).toBe("up");
  });
});

describe("ShiftController in Dynamic", () => {
  it("does not upshift on lift-off, then relaxes after 2 s", () => {
    const c = new ShiftController();
    expect(c.update(sample({ rpm: 6500, throttle: 1 }), "dynamic", 0)).toBeNull(); // sporty: hold to 6800
    expect(c.update(sample({ rpm: 6400, throttle: 0 }), "dynamic", 100)).toBeNull(); // lift for a corner
    expect(c.update(sample({ rpm: 6000, throttle: 0 }), "dynamic", 1500)).toBeNull();
    expect(c.update(sample({ rpm: 5500, throttle: 0 }), "dynamic", 2100)).toBe("up"); // relaxed: >= 3800
  });

  it("downshifts at the sport point while braking after hard acceleration", () => {
    const c = new ShiftController();
    c.update(sample({ rpm: 6800, throttle: 1 }), "dynamic", 0);
    expect(c.update(sample({ rpm: 3900, throttle: 0 }), "dynamic", 500)).toBe("down");
  });

  it("does not shift back and forth when throttle hovers around 60 %", () => {
    const c = new ShiftController();
    let gear = 3;
    let shifts = 0;
    for (let now = 0; now < 5000; now += 50) {
      const throttle = 0.55 + 0.1 * Math.sin(now / 200); // 45..65 %
      const rpm = 2800 + (now % 700); // 2800..3499: between the relaxed points
      const direction = c.update(sample({ gear, rpm, throttle }), "dynamic", now);
      if (direction) {
        c.markShifted(gear, direction, now);
        gear += direction === "up" ? 1 : -1;
        shifts += 1;
      }
    }
    expect(shifts).toBe(0);
  });

  it("kicks down as soon as throttle passes 80 %", () => {
    const c = new ShiftController();
    expect(c.update(sample({ rpm: 3200, throttle: 0.5 }), "dynamic", 0)).toBeNull();
    expect(c.update(sample({ rpm: 3200, throttle: 0.8 }), "dynamic", 50)).toBeNull();
    expect(c.update(sample({ rpm: 3200, throttle: 0.81 }), "dynamic", 100)).toBe("down");
  });
});
