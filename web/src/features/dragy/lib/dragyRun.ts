/**
 * Dragy-style performance timing from telemetry samples (pure, no React).
 *
 * A run starts when the car launches from a standstill. It times 0-60 mph, 0-100 mph and the quarter mile (distance
 * integrated from speed), and tracks the top speed until the run resets: the car has to stand still for
 * `RESET_AFTER_S` to reset it, which also arms the next run.
 *
 * Two clocks: measurements use the game's packet timestamps (`t`), so they don't depend on network or frame timing;
 * the save and reset countdowns use the local clock (`clock`), so they also run while the game is paused.
 */

export const MPH_TO_MPS = 0.44704;
export const ZERO_SIXTY_MPS = 60 * MPH_TO_MPS;
export const ZERO_HUNDRED_MPS = 100 * MPH_TO_MPS;
export const QUARTER_MILE_M = 402.336;

/** Below this the car counts as standing still (Forza reports tiny speeds at rest). ~0.7 km/h. */
export const STILL_MPS = 0.2;
/** Standing still this long resets the run and arms the next one. */
export const RESET_AFTER_S = 3;
/** A reached time, or a top speed that stopped rising, is saved this long after it was set (if it is a record). */
export const SAVE_AFTER_S = 2;
/**
 * The save countdown shows only after this long (it then completes in the rest of `SAVE_AFTER_S`), so a top speed
 * that keeps rising, restarting the countdown with every new value, doesn't make it flicker.
 */
export const SAVE_INDICATOR_DELAY_S = 0.75;
/**
 * A longer gap between samples (game paused, background tab, lost packets) interrupts the timing: targets not reached
 * yet are no longer timed in this run, since the gap would make them wrong.
 */
export const MAX_GAP_S = 0.5;
/** The top speed counts as "changed" (restarting its save countdown) only when it rises by at least this much. */
export const TOP_SPEED_STEP_MPS = 0.05;

export type DragySample = {
  /** Game time in seconds (packet `timestampMs` / 1000). */
  t: number;
  /** Local clock in seconds (`performance.now()` / 1000). */
  clock: number;
  /** m/s */
  speed: number;
  ordinal: number;
  /** Performance index (PI). */
  rating: number;
  /** False while the game is paused or in menus: such samples are ignored. */
  live: boolean;
};

/** A timed target. `reachedAt` is the local clock time it was reached (its save countdown starts there). */
export type Milestone = { time: number; reachedAt: number };
export type QuarterMile = Milestone & { speedMps: number };
/** `changedAt`: local clock time of the last rise by at least `TOP_SPEED_STEP_MPS` (from `anchorMps`). */
export type TopSpeed = {
  speedMps: number;
  changedAt: number;
  anchorMps: number;
};

export type DragyRun = {
  id: number;
  ordinal: number;
  rating: number;
  /** Game time of the launch (the last sample at a standstill, extrapolated back to zero speed). */
  startT: number;
  /** Seconds since the launch, while timing. */
  elapsed: number;
  /** Metres since the launch, until the quarter mile is reached. */
  distanceM: number;
  /** False once the feed was interrupted: targets not reached yet are no longer timed. */
  timing: boolean;
  zeroSixty: Milestone | null;
  zeroHundred: Milestone | null;
  quarterMile: QuarterMile | null;
  topSpeed: TopSpeed | null;
  /** Local clock time the car came to rest; the run resets `RESET_AFTER_S` later. */
  stillSince: number | null;
};

export type DragyState = {
  /** Standing still with no run: the next launch starts one. */
  ready: boolean;
  run: DragyRun | null;
  /** Last live sample, for interpolation and gap detection. */
  last: { t: number; speed: number } | null;
  /** Car of the last live sample (kept while the game is paused). */
  car: { ordinal: number; rating: number } | null;
  nextId: number;
};

export const INITIAL_DRAGY_STATE: DragyState = {
  ready: false,
  run: null,
  last: null,
  car: null,
  nextId: 1,
};

/** All timed targets reached (the top speed is still tracked). */
export const timingComplete = (run: DragyRun) =>
  run.zeroSixty !== null && run.zeroHundred !== null && run.quarterMile !== null;

type Point = { t: number; speed: number };

/** Advances the state by one telemetry sample. Returns the same object when nothing changed. */
export function stepDragy(state: DragyState, sample: DragySample): DragyState {
  const { t, clock, ordinal, rating } = sample;
  // The reset deadline runs on the local clock, so check it on every sample, paused ones too: otherwise a pause that
  // outlasts it, followed by a first packet that already shows movement, would carry the old run on.
  if (state.run?.stillSince != null && clock - state.run.stillSince >= RESET_AFTER_S) {
    state = { ...state, ready: true, run: null };
  }
  if (!sample.live || ordinal <= 0 || !Number.isFinite(t) || !Number.isFinite(sample.speed)) return state;

  const prev = state.last;
  const dt = prev ? t - prev.t : 0;
  if (prev && dt === 0) return state; // same game time: nothing new
  const cur: Point = { t, speed: Math.max(0, sample.speed) };
  const continuous = prev !== null && dt > 0 && dt <= MAX_GAP_S;
  const still = cur.speed < STILL_MPS;
  const car = state.car?.ordinal === ordinal && state.car.rating === rating ? state.car : { ordinal, rating };
  state = { ...state, car };

  let run = state.run;
  // Another car, or the same car with a different tune: its records are separate, so start over.
  if (run && (run.ordinal !== ordinal || run.rating !== rating)) run = null;

  if (!run) {
    if (still) return { ...state, ready: true, run: null, last: cur };
    // Moving: only a launch straight from a standstill starts a run.
    if (!state.ready || !continuous || !prev) return { ...state, ready: false, run: null, last: cur };
    // The car may already creep below STILL_MPS at `prev`: extrapolate back to zero speed (at most one interval).
    const creep = cur.speed > prev.speed ? (prev.speed / (cur.speed - prev.speed)) * dt : 0;
    const launched: DragyRun = {
      id: state.nextId,
      ordinal,
      rating,
      startT: prev.t - Math.min(creep, dt),
      elapsed: 0,
      distanceM: 0,
      timing: true,
      zeroSixty: null,
      zeroHundred: null,
      quarterMile: null,
      topSpeed: null,
      stillSince: null,
    };
    return {
      ...state,
      ready: false,
      run: advance(launched, prev, cur, clock),
      last: cur,
      nextId: state.nextId + 1,
    };
  }

  run =
    continuous && prev
      ? advance(run, prev, cur, clock)
      : {
          ...run,
          timing: run.timing && timingComplete(run),
          topSpeed: trackTopSpeed(run.topSpeed, cur.speed, clock),
        };

  if (still) {
    const since = run.stillSince ?? clock;
    if (clock - since >= RESET_AFTER_S) return { ...state, ready: true, run: null, last: cur };
    run = { ...run, stillSince: since };
  } else if (run.stillSince !== null) {
    run = { ...run, stillSince: null };
  }
  return { ...state, run, last: cur };
}

/** Applies one continuous segment `prev` -> `cur` to a run. */
function advance(run: DragyRun, prev: Point, cur: Point, clock: number): DragyRun {
  const next: DragyRun = {
    ...run,
    topSpeed: trackTopSpeed(run.topSpeed, cur.speed, clock),
  };
  if (!run.timing || timingComplete(run)) return next;

  const dt = cur.t - prev.t;
  next.elapsed = cur.t - run.startT;

  // Speed targets: interpolate the crossing time between the two samples.
  const reach = (target: number): Milestone | null => {
    if (cur.speed < target) return null;
    const frac = prev.speed >= target ? 0 : (target - prev.speed) / (cur.speed - prev.speed);
    return { time: prev.t + frac * dt - run.startT, reachedAt: clock };
  };
  next.zeroSixty = run.zeroSixty ?? reach(ZERO_SIXTY_MPS);
  next.zeroHundred = run.zeroHundred ?? reach(ZERO_HUNDRED_MPS);

  // Distance: trapezoidal integration of speed, until the quarter mile is reached.
  if (!run.quarterMile) {
    const d0 = run.distanceM;
    const d1 = d0 + ((prev.speed + cur.speed) / 2) * dt;
    if (d1 >= QUARTER_MILE_M) {
      const frac = d1 > d0 ? (QUARTER_MILE_M - d0) / (d1 - d0) : 1;
      next.quarterMile = {
        time: prev.t + frac * dt - run.startT,
        speedMps: prev.speed + frac * (cur.speed - prev.speed),
        reachedAt: clock,
      };
      next.distanceM = QUARTER_MILE_M;
    } else {
      next.distanceM = d1;
    }
  }
  return next;
}

function trackTopSpeed(top: TopSpeed | null, speed: number, clock: number): TopSpeed | null {
  if (speed < STILL_MPS && !top) return null;
  if (!top) return { speedMps: speed, changedAt: clock, anchorMps: speed };
  if (speed <= top.speedMps) return top;
  // Tiny rises while holding top speed don't restart the save countdown; the saved value is the true maximum.
  return speed >= top.anchorMps + TOP_SPEED_STEP_MPS
    ? { speedMps: speed, changedAt: clock, anchorMps: speed }
    : { ...top, speedMps: speed };
}
