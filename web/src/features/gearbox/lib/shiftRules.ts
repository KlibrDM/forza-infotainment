/**
 * Auto gearbox shift points per drive mode. Pure functions plus the Dynamic mode's latch;
 * see `shiftController.ts` for the guards, the shift delay and the traction check.
 */

export const DRIVE_MODES = ["comfort", "dynamic", "sport"] as const;
export type DriveMode = (typeof DRIVE_MODES)[number];

export const DRIVE_MODE_LABEL: Record<DriveMode, string> = {
  comfort: "Comfort",
  dynamic: "Dynamic",
  sport: "Sport",
};

export type ShiftDirection = "up" | "down";

/**
 * Relaxed shift points (Comfort, and Dynamic while relaxed). These are ceilings: on low-revving
 * engines the upshift point drops to a fraction of the Sport upshift point, so Comfort always
 * shifts up before Sport, and the downshift point keeps the same ratio to it (2000 / 3800 ≈ 0.53).
 */
export const RELAXED_UPSHIFT_RPM = 3800;
export const RELAXED_DOWNSHIFT_RPM = 2000;
export const RELAXED_UPSHIFT_OF_SPORT_UPSHIFT = 0.75;
export const RELAXED_DOWNSHIFT_OF_UPSHIFT = 0.53;
/**
 * Sport shift points (Sport, and Dynamic while sporty): shift up this far below the engine's
 * maximum RPM (whichever is larger), and down at a fraction of that upshift point.
 */
export const SPORT_UPSHIFT_MIN_MARGIN_RPM = 1000;
export const SPORT_UPSHIFT_MARGIN_FRACTION = 0.15;
export const SPORT_DOWNSHIFT_OF_UPSHIFT = 0.65;
/**
 * The 1st -> 2nd ratio step is usually the largest (2nd often runs at ~0.6x the RPM of 1st), so an
 * upshift into 2nd could land below 0.65 x the upshift point and drop straight back to 1st.
 */
export const SPORT_DOWNSHIFT_OF_UPSHIFT_IN_SECOND = 0.55;

/** Dynamic turns sporty as soon as throttle (0..1) goes above this... */
export const DYNAMIC_SPORT_ENTER_THROTTLE = 0.8;
/** ...and relaxes only after throttle stays below this... */
export const DYNAMIC_SPORT_EXIT_THROTTLE = 0.45;
/** ...for this long. In between it keeps its state, so hovering at any throttle never flips the shift points. */
export const DYNAMIC_SPORT_EXIT_HOLD_MS = 2000;

export type ShiftPoints = { upshiftRpm: number; downshiftRpm: number };

/** Sport upshift point: max RPM minus 15 % of it, but at least 1000 RPM below the maximum. */
export function sportUpshiftRpm(maxRpm: number): number {
  return maxRpm - Math.max(SPORT_UPSHIFT_MIN_MARGIN_RPM, maxRpm * SPORT_UPSHIFT_MARGIN_FRACTION);
}

/** RPM at or above which to shift up, and at or below which to shift down, in the current `gear` (1..10). */
export function shiftPoints(sporty: boolean, maxRpm: number, gear: number): ShiftPoints {
  const sportUp = sportUpshiftRpm(maxRpm);
  if (!sporty) {
    const upshiftRpm = Math.min(RELAXED_UPSHIFT_RPM, RELAXED_UPSHIFT_OF_SPORT_UPSHIFT * sportUp);
    return { upshiftRpm, downshiftRpm: Math.min(RELAXED_DOWNSHIFT_RPM, RELAXED_DOWNSHIFT_OF_UPSHIFT * upshiftRpm) };
  }
  const downFraction = gear === 2 ? SPORT_DOWNSHIFT_OF_UPSHIFT_IN_SECOND : SPORT_DOWNSHIFT_OF_UPSHIFT;
  return { upshiftRpm: sportUp, downshiftRpm: sportUp * downFraction };
}

/** Whether a drive mode uses the Sport shift points right now (`dynamicSporty` comes from `DynamicLatch`). */
export function usesSportPoints(mode: DriveMode, dynamicSporty: boolean): boolean {
  return mode === "sport" || (mode === "dynamic" && dynamicSporty);
}

/** Which way the RPM rules say to shift, ignoring every other guard. */
export function rpmShiftDirection(sporty: boolean, rpm: number, maxRpm: number, gear: number): ShiftDirection | null {
  const { upshiftRpm, downshiftRpm } = shiftPoints(sporty, maxRpm, gear);
  if (rpm >= upshiftRpm) return "up";
  if (rpm <= downshiftRpm) return "down";
  return null;
}

/**
 * Dynamic mode's relaxed/sporty state, with hysteresis: sporty immediately above 80 % throttle,
 * relaxed again only after 2 s below 45 %. Lifting off for a corner therefore keeps the gear
 * (no upshift on lift-off), and flooring it kicks down right away.
 */
export class DynamicLatch {
  private state = false;
  private lowSince: number | null = null;

  get sporty(): boolean {
    return this.state;
  }

  /** Feed every sample; `now` in ms. Returns the new state. */
  update(throttle: number, now: number): boolean {
    if (throttle > DYNAMIC_SPORT_ENTER_THROTTLE) {
      this.state = true;
      this.lowSince = null;
    } else if (throttle < DYNAMIC_SPORT_EXIT_THROTTLE) {
      this.lowSince ??= now;
      if (now - this.lowSince >= DYNAMIC_SPORT_EXIT_HOLD_MS) this.state = false;
    } else {
      this.lowSince = null;
    }
    return this.state;
  }

  reset(): void {
    this.state = false;
    this.lowSince = null;
  }
}
