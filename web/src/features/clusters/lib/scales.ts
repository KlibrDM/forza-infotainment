/**
 * Instrument scales shared by every cluster: how far a speedometer or rev counter reads for the car being driven,
 * where its labels go, and the values the game doesn't send.
 */
import type { SpeedUnit } from "@/stores/settingsStore";

/** Speedometer end of scale by the car's PI: the first row whose `maxPi` the PI doesn't exceed. */
export const SPEED_DIAL_MAX: { maxPi: number; kmh: number; mph: number }[] = [
  { maxPi: 500, kmh: 240, mph: 160 },
  { maxPi: 700, kmh: 320, mph: 200 },
  { maxPi: 800, kmh: 360, mph: 220 },
  { maxPi: 900, kmh: 440, mph: 280 },
  { maxPi: Infinity, kmh: 480, mph: 300 },
];

/** Speedometer end of scale for a car's PI (the slowest scale when the PI is unknown). */
export function speedDialMax(pi: number | undefined, unit: SpeedUnit): number {
  const row = SPEED_DIAL_MAX.find((r) => (pi ?? 0) <= r.maxPi) ?? SPEED_DIAL_MAX[SPEED_DIAL_MAX.length - 1];
  return unit === "mph" ? row.mph : row.kmh;
}

/** Label steps tried in order; the first that divides the scale into at most `maxSteps` steps wins. */
const LABEL_STEPS = [10, 20, 40, 30, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000];

/**
 * A readable step between the labelled (major) ticks of a scale from 0 to `max`: one of 10, 20, 40, 30, 25, 50…
 * that divides `max` evenly into at most `maxSteps` steps (13 keeps a big dial's labels apart: 0 to 260 by 20).
 * When none divides it, the first that fits with `max` on a half step, so the scale ends on an unlabelled minor tick
 * (380 by 40: labels up to 360). Falls back to `max` itself.
 */
export function labelStep(max: number, maxSteps = 13): number {
  if (!(max > 0)) return 1;
  const fits = (step: number) => max / step <= maxSteps;
  return (
    LABEL_STEPS.find((step) => max % step === 0 && fits(step)) ??
    LABEL_STEPS.find((step) => max % (step / 2) === 0 && fits(step)) ??
    max
  );
}

/** Rev counter scale when the car's maximum rpm is unknown. */
export const DEFAULT_RPM_DIAL_MAX = 8000;

/** Rev counter end of scale: the car's maximum rpm rounded up to the next 1000. */
export function rpmDialMax(engineMaxRpm: number | undefined): number {
  if (!engineMaxRpm || !(engineMaxRpm > 0) || !Number.isFinite(engineMaxRpm)) return DEFAULT_RPM_DIAL_MAX;
  return Math.max(1000, Math.ceil(engineMaxRpm / 1000 - 1e-9) * 1000);
}

/** Rev counter label step: every 1000 rpm, or 2000 for engines that rev past 12 000. */
export const rpmLabelStep = (dialMax: number) => (dialMax > 12_000 ? 2000 : 1000);

/** The red zone starts at this share of the car's maximum rpm (the same point the vehicle panel's rpm bar turns red). */
export const REDLINE_FRACTION = 0.9;

/** Where the red zone starts, rounded down to 100 rpm. Undefined while the maximum rpm is unknown. */
export function redlineRpm(engineMaxRpm: number | undefined): number | undefined {
  if (!engineMaxRpm || !(engineMaxRpm > 0)) return undefined;
  return Math.floor((engineMaxRpm * REDLINE_FRACTION) / 100) * 100;
}

/**
 * Coolant temperature shown by clusters. Forza's Data Out has no coolant (or oil) temperature, so gauges sit at a
 * normal operating temperature.
 */
export const COOLANT_TEMP_C = 90;

/** Idle speed assumed when the game hasn't sent the car's (`engineIdleRpm`). */
export const DEFAULT_IDLE_RPM = 800;

/** Simulated oil pressure: the gauge share at idle, and the share it holds from `OIL_PRESSURE_FULL_RPM` up. */
export const OIL_PRESSURE_IDLE = 0.25;
export const OIL_PRESSURE_HIGH = 0.75;
export const OIL_PRESSURE_FULL_RPM = 3500;

/**
 * Simulated oil pressure as a 0..1 gauge share. Forza sends no oil pressure, so it follows the revs: from 0 (engine
 * stopped) to a quarter at idle, then linearly up to three quarters at 3500 rpm, where it stays.
 */
export function oilPressureFraction(rpm: number, idleRpm: number | undefined): number {
  if (!(rpm > 0) || !Number.isFinite(rpm)) return 0;
  const idle = Math.min(idleRpm && idleRpm > 0 ? idleRpm : DEFAULT_IDLE_RPM, OIL_PRESSURE_FULL_RPM - 1);
  if (rpm <= idle) return (OIL_PRESSURE_IDLE * rpm) / idle;
  if (rpm >= OIL_PRESSURE_FULL_RPM) return OIL_PRESSURE_HIGH;
  return OIL_PRESSURE_IDLE + ((OIL_PRESSURE_HIGH - OIL_PRESSURE_IDLE) * (rpm - idle)) / (OIL_PRESSURE_FULL_RPM - idle);
}

/** Fuel share (0..1) below which the reserve warning shows. */
export const FUEL_RESERVE = 0.1;

/**
 * Gear as a cluster prints it, from Forza's raw gear (0 = reverse, 1..10 forward, 11+ = neutral): "R", "N", or the
 * gear number. With the auto gearbox driving, forward gears read "D1", "D2"… Empty string while there is no gear (no
 * data, menus).
 */
export function gearLabel(gear: number | undefined, auto: boolean): string {
  if (gear === undefined) return "";
  if (gear === 0) return "R";
  if (gear >= 11) return "N";
  return auto ? `D${gear}` : String(gear);
}
