import type { ShiftDirection } from "@/features/gearbox/lib/shiftRules";

/** Where the gear selector knob sits. Forza's raw gear: 0 = reverse, 1..10 forward, 11+ = neutral. */
export type GearSlot = "drive" | "neutral" | "reverse";
/** Slots the driver can drag the knob into (neutral isn't supported yet). */
export type GearTarget = Exclude<GearSlot, "neutral">;

/** The selector only moves below this speed. */
export const GEAR_SELECT_MAX_SPEED_KMH = 15;
/** Wait this long after telemetry shows a shift before pressing for the next one. */
export const GEAR_STEP_DELAY_MS = 50;
/**
 * Never press faster than this. The host holds each key for 50 ms and drops a press sent while the
 * key is still down; the game also needs to see the key go up to count the next press.
 */
export const MIN_PRESS_INTERVAL_MS = 100;
/** A press that hasn't changed the gear by then is sent again (the game missed it). */
export const PRESS_CONFIRM_TIMEOUT_MS = 500;
/**
 * Once the gear has left its old value for neutral, the game is shifting: wait this long for it to
 * land before pressing again. Shifts between 1st and reverse can sit in N longer than normal ones.
 */
export const SHIFT_SETTLE_TIMEOUT_MS = 1500;
export const MAX_RETRIES = 2;
/** Safety cap: 10th gear down to reverse is 10 presses. */
export const MAX_PRESSES = 12;
const POLL_MS = 16;

export function gearSlot(gear: number): GearSlot {
  if (gear === 0) return "reverse";
  if (gear >= 1 && gear <= 10) return "drive";
  return "neutral";
}

export function isInSlot(gear: number | undefined, target: GearTarget): boolean {
  return gear !== undefined && gearSlot(gear) === target;
}

/**
 * Telemetry passes through neutral on every shift (1 -> N -> 2), so the selector only shows neutral
 * once the gear has stayed there this long.
 */
export const NEUTRAL_DISPLAY_DELAY_MS = 300;

/**
 * Filters raw gears for display: forward and reverse gears pass straight through, neutral only after
 * it has lasted `delayMs`. Call `update` with every gear; `onChange` gets the gear to show.
 * With `holdNeutral` (a gear change is running) neutral is never shown: the last gear stays on
 * screen, and the delay starts over once the hold ends.
 */
export function createGearDisplayFilter(
  onChange: (gear: number | undefined) => void,
  delayMs: number = NEUTRAL_DISPLAY_DELAY_MS,
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    update(gear: number | undefined, holdNeutral = false) {
      if (gear !== undefined && gearSlot(gear) === "neutral") {
        if (holdNeutral) {
          clearTimeout(timer);
          timer = undefined;
          return;
        }
        timer ??= setTimeout(() => onChange(gear), delayMs);
        return;
      }
      clearTimeout(timer);
      timer = undefined;
      onChange(gear);
    },
    dispose() {
      clearTimeout(timer);
      timer = undefined;
    },
  };
}

export type GearChangeDeps = {
  /** Current raw gear from telemetry. */
  getGear: () => number | undefined;
  /** Sends one shift key press; false if it couldn't be sent. */
  press: (direction: ShiftDirection) => boolean;
  /** Called once: true when telemetry shows the target slot, false if it gave up. */
  onFinish: (success: boolean) => void;
};

/**
 * Steps the gearbox into `target`, one press at a time, driven by telemetry: press, wait until the
 * gear changes, wait 50 ms, press again. Into reverse that is one downshift per gear (3rd -> 2nd ->
 * 1st -> R); into drive it is a single upshift from reverse. Waiting for each shift means it never
 * overshoots. A press the game misses is retried after 500 ms (twice at most).
 * Returns a function that cancels it (onFinish is not called then).
 */
export function startGearChange(target: GearTarget, deps: GearChangeDeps, now: () => number = Date.now): () => void {
  const direction: ShiftDirection = target === "reverse" ? "down" : "up";
  let presses = 0;
  let retries = 0;
  let lastPressAt = 0;
  let gearAtPress: number | undefined;
  let shiftSeenAt: number | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let done = false;

  const finish = (success: boolean) => {
    done = true;
    deps.onFinish(success);
  };
  const wait = () => {
    timer = setTimeout(tick, POLL_MS);
  };

  function tick() {
    if (done) return;
    const gear = deps.getGear();
    const t = now();
    if (isInSlot(gear, target)) return finish(true);
    if (gear === undefined) return finish(false);

    if (presses > 0) {
      // Neutral shows up mid-shift (1 -> N -> 2), so it doesn't count as the shift having landed.
      if (gear === gearAtPress || gearSlot(gear) === "neutral") {
        // Unchanged: the press may have been missed. Moved into neutral: the game is shifting.
        const timeout = gear === gearAtPress ? PRESS_CONFIRM_TIMEOUT_MS : SHIFT_SETTLE_TIMEOUT_MS;
        if (t - lastPressAt < timeout) return wait();
        if (retries >= MAX_RETRIES) return finish(false);
        retries += 1;
      } else {
        shiftSeenAt ??= t;
        if (t - shiftSeenAt < GEAR_STEP_DELAY_MS || t - lastPressAt < MIN_PRESS_INTERVAL_MS) return wait();
      }
    }

    if (presses >= MAX_PRESSES || !deps.press(direction)) return finish(false);
    presses += 1;
    lastPressAt = t;
    gearAtPress = gear;
    shiftSeenAt = null;
    wait();
  }

  tick();
  return () => {
    done = true;
    clearTimeout(timer);
  };
}
