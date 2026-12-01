import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  GEAR_STEP_DELAY_MS,
  MAX_RETRIES,
  MIN_PRESS_INTERVAL_MS,
  NEUTRAL_DISPLAY_DELAY_MS,
  PRESS_CONFIRM_TIMEOUT_MS,
  SHIFT_SETTLE_TIMEOUT_MS,
  createGearDisplayFilter,
  gearSlot,
  isInSlot,
  startGearChange,
} from "@/features/gearbox/lib/gearChange";
import type { ShiftDirection } from "@/features/gearbox/lib/shiftRules";

/**
 * A fake game: applies each key press to the gear after `shiftMs`, optionally ignoring some presses.
 * With `neutralAfterMs`, telemetry shows neutral (11) from then until the shift lands, like FH does.
 */
function fakeGame(startGear: number, shiftMs = 120, ignore: number[] = [], neutralAfterMs: number | null = null) {
  let gear = startGear;
  const presses: { direction: ShiftDirection; at: number }[] = [];
  const press = (direction: ShiftDirection) => {
    const index = presses.length;
    presses.push({ direction, at: Date.now() });
    if (!ignore.includes(index)) {
      const from = gear;
      if (neutralAfterMs !== null) setTimeout(() => (gear = 11), neutralAfterMs);
      setTimeout(() => {
        gear = from;
        if (direction === "down") gear = gear >= 11 ? 0 : Math.max(0, gear - 1);
        else gear = gear === 0 || gear >= 11 ? 1 : Math.min(10, gear + 1);
      }, shiftMs);
    }
    return true;
  };
  return { press, presses, getGear: () => gear };
}

describe("gearSlot", () => {
  it("maps Forza's raw gear", () => {
    expect(gearSlot(0)).toBe("reverse");
    expect(gearSlot(1)).toBe("drive");
    expect(gearSlot(10)).toBe("drive");
    expect(gearSlot(11)).toBe("neutral");
    expect(isInSlot(undefined, "drive")).toBe(false);
  });
});

describe("createGearDisplayFilter", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("hides the neutral blip of a normal shift (1 -> N -> 2)", () => {
    const onChange = vi.fn();
    const filter = createGearDisplayFilter(onChange);
    filter.update(1);
    filter.update(11);
    vi.advanceTimersByTime(NEUTRAL_DISPLAY_DELAY_MS - 1);
    filter.update(2);
    vi.advanceTimersByTime(1000);
    expect(onChange.mock.calls.map(([g]) => g)).toEqual([1, 2]);
  });

  it("shows neutral once it has lasted 300 ms", () => {
    const onChange = vi.fn();
    const filter = createGearDisplayFilter(onChange);
    filter.update(3);
    filter.update(11);
    filter.update(11); // repeated packets don't restart the delay
    vi.advanceTimersByTime(NEUTRAL_DISPLAY_DELAY_MS);
    expect(onChange).toHaveBeenLastCalledWith(11);
  });

  it("passes reverse and missing data straight through", () => {
    const onChange = vi.fn();
    const filter = createGearDisplayFilter(onChange);
    filter.update(0);
    filter.update(undefined);
    expect(onChange.mock.calls.map(([g]) => g)).toEqual([0, undefined]);
  });

  it("never shows neutral while held, and restarts the delay when the hold ends", () => {
    const onChange = vi.fn();
    const filter = createGearDisplayFilter(onChange);
    filter.update(1);
    filter.update(11, true); // 1 -> N -> R during a drag change
    vi.advanceTimersByTime(1000);
    filter.update(11, true);
    expect(onChange.mock.calls.map(([g]) => g)).toEqual([1]);
    filter.update(11, false); // hold ended while still in neutral
    vi.advanceTimersByTime(NEUTRAL_DISPLAY_DELAY_MS - 1);
    expect(onChange).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(onChange).toHaveBeenLastCalledWith(11);
  });

  it("stops after dispose", () => {
    const onChange = vi.fn();
    const filter = createGearDisplayFilter(onChange);
    filter.update(11);
    filter.dispose();
    vi.advanceTimersByTime(1000);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("startGearChange", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("downshifts one gear at a time until reverse, 50 ms after each shift lands", () => {
    const game = fakeGame(3);
    const onFinish = vi.fn();
    startGearChange("reverse", { ...game, onFinish });
    vi.advanceTimersByTime(2000);

    expect(onFinish).toHaveBeenCalledExactlyOnceWith(true);
    expect(game.getGear()).toBe(0);
    expect(game.presses.map((p) => p.direction)).toEqual(["down", "down", "down"]);
    for (let i = 1; i < game.presses.length; i++) {
      const gap = game.presses[i].at - game.presses[i - 1].at;
      expect(gap).toBeGreaterThanOrEqual(120 + GEAR_STEP_DELAY_MS); // shift time + delay
    }
  });

  it("never presses faster than the host can relay", () => {
    const game = fakeGame(5, 5); // a game that shifts almost instantly
    startGearChange("reverse", { ...game, onFinish: vi.fn() });
    vi.advanceTimersByTime(2000);
    expect(game.getGear()).toBe(0);
    for (let i = 1; i < game.presses.length; i++) {
      expect(game.presses[i].at - game.presses[i - 1].at).toBeGreaterThanOrEqual(MIN_PRESS_INTERVAL_MS);
    }
  });

  it("goes from reverse to drive with a single upshift", () => {
    const game = fakeGame(0);
    const onFinish = vi.fn();
    startGearChange("drive", { ...game, onFinish });
    vi.advanceTimersByTime(1000);
    expect(onFinish).toHaveBeenCalledExactlyOnceWith(true);
    expect(game.presses.map((p) => p.direction)).toEqual(["up"]);
    expect(game.getGear()).toBe(1);
  });

  it("waits through the neutral shown mid-shift instead of pressing again", () => {
    const toDrive = fakeGame(0, 120, [], 60);
    startGearChange("drive", { ...toDrive, onFinish: vi.fn() });
    vi.advanceTimersByTime(2000);
    expect(toDrive.presses).toHaveLength(1);
    expect(toDrive.getGear()).toBe(1); // not 2

    const toReverse = fakeGame(3, 120, [], 60);
    startGearChange("reverse", { ...toReverse, onFinish: vi.fn() });
    vi.advanceTimersByTime(3000);
    expect(toReverse.presses).toHaveLength(3);
    expect(toReverse.getGear()).toBe(0);
  });

  it("does not press again while a 1st <-> reverse shift sits in neutral for a while", () => {
    // N shows 40 ms after the press and lasts ~1 s, past the 500 ms missed-press timeout.
    for (const [start, target, landed] of [
      [0, "drive", 1],
      [1, "reverse", 0],
    ] as const) {
      const game = fakeGame(start, 1000, [], 40);
      const onFinish = vi.fn();
      startGearChange(target, { ...game, onFinish });
      vi.advanceTimersByTime(3000);
      expect(onFinish).toHaveBeenCalledExactlyOnceWith(true);
      expect(game.presses).toHaveLength(1);
      expect(game.getGear()).toBe(landed);
    }
  });

  it("presses again if the gear stays in neutral past the settle timeout", () => {
    // Reverse -> up lands in a lasting N (not confirmed for FH6); a second press reaches 1st.
    let gear = 0;
    const presses: ShiftDirection[] = [];
    const press = (direction: ShiftDirection) => {
      presses.push(direction);
      setTimeout(() => (gear = gear === 0 ? 11 : 1), 80);
      return true;
    };
    const onFinish = vi.fn();
    startGearChange("drive", { getGear: () => gear, press, onFinish });
    vi.advanceTimersByTime(SHIFT_SETTLE_TIMEOUT_MS - 100);
    expect(presses).toHaveLength(1);
    vi.advanceTimersByTime(1000);
    expect(presses).toEqual(["up", "up"]);
    expect(onFinish).toHaveBeenCalledExactlyOnceWith(true);
  });

  it("finishes immediately when already in the target slot", () => {
    const game = fakeGame(4);
    const onFinish = vi.fn();
    startGearChange("drive", { ...game, onFinish });
    expect(onFinish).toHaveBeenCalledExactlyOnceWith(true);
    expect(game.presses).toHaveLength(0);
  });

  it("retries a press the game missed", () => {
    const game = fakeGame(2, 120, [1]); // second press is lost
    const onFinish = vi.fn();
    startGearChange("reverse", { ...game, onFinish });
    vi.advanceTimersByTime(3000);
    expect(onFinish).toHaveBeenCalledExactlyOnceWith(true);
    expect(game.presses).toHaveLength(3);
    expect(game.presses[2].at - game.presses[1].at).toBeGreaterThanOrEqual(PRESS_CONFIRM_TIMEOUT_MS);
  });

  it("gives up when the game never responds", () => {
    const game = fakeGame(2, 120, [0, 1, 2, 3, 4]);
    const onFinish = vi.fn();
    startGearChange("reverse", { ...game, onFinish });
    vi.advanceTimersByTime(5000);
    expect(onFinish).toHaveBeenCalledExactlyOnceWith(false);
    expect(game.presses).toHaveLength(1 + MAX_RETRIES);
  });

  it("gives up when the press can't be sent", () => {
    const onFinish = vi.fn();
    startGearChange("reverse", { getGear: () => 3, press: () => false, onFinish });
    expect(onFinish).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("stops pressing when cancelled", () => {
    const game = fakeGame(5);
    const onFinish = vi.fn();
    const cancel = startGearChange("reverse", { ...game, onFinish });
    vi.advanceTimersByTime(200);
    cancel();
    const sent = game.presses.length;
    vi.advanceTimersByTime(3000);
    expect(game.presses).toHaveLength(sent);
    expect(onFinish).not.toHaveBeenCalled();
  });
});
