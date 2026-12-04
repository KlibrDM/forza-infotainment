import { describe, expect, it } from "vitest";

import {
  INITIAL_DRAGY_STATE,
  QUARTER_MILE_M,
  RESET_AFTER_S,
  ZERO_HUNDRED_MPS,
  ZERO_SIXTY_MPS,
  stepDragy,
  type DragySample,
  type DragyState,
} from "@/features/dragy/lib/dragyRun";

const HZ = 60;
const sample = (t: number, speed: number, extra: Partial<DragySample> = {}): DragySample => ({
  t,
  clock: t,
  speed,
  ordinal: 3001,
  rating: 850,
  live: true,
  ...extra,
});

/** Feeds samples at 60 Hz from `from` for `seconds`, speed given by `speedAt(t)`. */
function drive(state: DragyState, from: number, seconds: number, speedAt: (t: number) => number): DragyState {
  const n = Math.round(seconds * HZ);
  for (let i = 1; i <= n; i++) {
    const t = from + i / HZ;
    state = stepDragy(state, sample(t, speedAt(t)));
  }
  return state;
}

describe("stepDragy", () => {
  it("arms at a standstill and does not start a run without one", () => {
    let s = stepDragy(INITIAL_DRAGY_STATE, sample(0, 20));
    s = drive(s, 0, 1, () => 20);
    expect(s.ready).toBe(false);
    expect(s.run).toBeNull();
    s = drive(s, 1, 0.5, () => 0);
    expect(s.ready).toBe(true);
    expect(s.run).toBeNull();
  });

  it("times 0-60, 0-100 and the quarter mile under constant acceleration", () => {
    const a = 10; // m/s², launch at t = 1
    let s = drive(INITIAL_DRAGY_STATE, 0, 1, () => 0);
    s = drive(s, 1, 12, (t) => a * (t - 1));
    const run = s.run!;
    expect(run).not.toBeNull();
    expect(run.zeroSixty!.time).toBeCloseTo(ZERO_SIXTY_MPS / a, 2);
    expect(run.zeroHundred!.time).toBeCloseTo(ZERO_HUNDRED_MPS / a, 2);
    // d = a t² / 2
    const qmTime = Math.sqrt((2 * QUARTER_MILE_M) / a);
    expect(run.quarterMile!.time).toBeCloseTo(qmTime, 2);
    expect(run.quarterMile!.speedMps).toBeCloseTo(a * qmTime, 1);
    expect(run.distanceM).toBe(QUARTER_MILE_M); // stops at the quarter mile
    expect(run.topSpeed!.speedMps).toBeCloseTo(120, 0);
  });

  it("keeps reached times when the car slows and resets after standing still", () => {
    let s = drive(INITIAL_DRAGY_STATE, 0, 1, () => 0);
    s = drive(s, 1, 4, (t) => 10 * (t - 1)); // up to 40 m/s: 0-60 reached, 0-100 not
    s = drive(s, 5, 4, (t) => Math.max(0, 40 - 20 * (t - 5))); // brake to 0 at t = 7
    const run = s.run!;
    expect(run.zeroSixty).not.toBeNull();
    expect(run.zeroHundred).toBeNull();
    expect(run.stillSince).not.toBeNull();
    // Moving again before the reset keeps the run.
    s = drive(s, 9, 0.5, () => 5);
    expect(s.run?.id).toBe(run.id);
    expect(s.run?.stillSince).toBeNull();
    s = drive(s, 9.5, RESET_AFTER_S - 0.2, () => 0);
    expect(s.run?.id).toBe(run.id);
    s = drive(s, 9.5 + RESET_AFTER_S - 0.2, 0.3, () => 0);
    expect(s.run).toBeNull();
    expect(s.ready).toBe(true);
    // The next launch is a new run.
    s = drive(s, 13, 1, () => 10);
    expect(s.run?.id).toBe(run.id + 1);
  });

  it("raises the top speed and restarts its countdown only on real changes", () => {
    let s = drive(INITIAL_DRAGY_STATE, 0, 1, () => 0);
    s = drive(s, 1, 5, (t) => Math.min(50, 20 * (t - 1)));
    const changedAt = s.run!.topSpeed!.changedAt;
    expect(changedAt).toBeCloseTo(3.5, 1); // 50 m/s reached at t = 3.5
    s = drive(s, 6, 1, (t) => 50 + (t - 6) * 0.01); // creeping up by 0.01 m/s
    expect(s.run!.topSpeed!.speedMps).toBeCloseTo(50.01, 3);
    expect(s.run!.topSpeed!.changedAt).toBe(changedAt);
    s = drive(s, 7, 1, () => 55);
    expect(s.run!.topSpeed!.speedMps).toBe(55);
    expect(s.run!.topSpeed!.changedAt).toBeCloseTo(7 + 1 / HZ, 3);
  });

  it("stops timing after a gap in the feed but keeps tracking the top speed", () => {
    let s = drive(INITIAL_DRAGY_STATE, 0, 1, () => 0);
    s = drive(s, 1, 2, (t) => 10 * (t - 1)); // 20 m/s
    s = stepDragy(s, sample(5, 30)); // 2 s without samples
    s = drive(s, 5, 10, () => 60);
    const run = s.run!;
    expect(run.timing).toBe(false);
    expect(run.zeroSixty).toBeNull();
    expect(run.quarterMile).toBeNull();
    expect(run.topSpeed!.speedMps).toBe(60);
  });

  it("resets a stopped run when a pause outlasts the reset delay, even if the car is rolling on resume", () => {
    let s = drive(INITIAL_DRAGY_STATE, 0, 1, () => 0);
    s = drive(s, 1, 3, (t) => 10 * (t - 1)); // to 30 m/s
    s = drive(s, 4, 2, (t) => Math.max(0, 30 - 20 * (t - 4))); // stopped at t = 5.5
    expect(s.run?.stillSince).not.toBeNull();
    for (let i = 1; i <= 300; i++) s = stepDragy(s, sample(6 + i / HZ, 0, { live: false })); // paused for 5 s
    expect(s.run).toBeNull(); // reset during the pause, as the countdown showed
    s = stepDragy(s, sample(11.1, 0.5)); // first packet after the pause: already rolling
    expect(s.run).toBeNull(); // not appended to the old run; the launch itself was not seen, so no new run either
  });

  it("ignores paused samples", () => {
    let s = drive(INITIAL_DRAGY_STATE, 0, 1, () => 0);
    const paused = stepDragy(s, sample(1.1, 0, { live: false }));
    expect(paused).toBe(s);
    s = stepDragy(s, sample(1.1, 0, { ordinal: 0 }));
    expect(s.ready).toBe(true);
  });

  it("starts over when the car or its rating changes", () => {
    let s = drive(INITIAL_DRAGY_STATE, 0, 1, () => 0);
    s = drive(s, 1, 2, (t) => 10 * (t - 1));
    expect(s.run).not.toBeNull();
    s = stepDragy(s, sample(3.1, 20, { rating: 900 }));
    expect(s.run).toBeNull();
    expect(s.ready).toBe(false);
  });
});
