import dayjs from "dayjs";
import duration from "dayjs/plugin/duration";

import type { BoostUnit, PowerUnit, SpeedUnit, TempUnit, TorqueUnit } from "@/stores/settingsStore";

dayjs.extend(duration);

/** Lap / race time: m:ss.SSS (or h:mm:ss for long sessions). */
export function formatLapTime(seconds: number | undefined): string {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds <= 0) return "--:--.---";
  // Whole milliseconds: dayjs prints fractional ones verbatim ("0:14.500.40000000001").
  const d = dayjs.duration(Math.round(seconds * 1000));
  return seconds >= 3600 ? d.format("H:mm:ss") : d.format("m:ss.SSS");
}

export const speedFromKmh = (kmh: number, unit: SpeedUnit) => (unit === "mph" ? kmh / 1.609344 : kmh);
/** Metres per second to km/h. */
export const mpsToKmh = (mps: number) => mps * 3.6;

export const speedLabel = (unit: SpeedUnit) => (unit === "mph" ? "mph" : "km/h");

export const tempFromC = (c: number, unit: TempUnit) => (unit === "f" ? c * 1.8 + 32 : c);
export const tempLabel = (unit: TempUnit) => (unit === "f" ? "°F" : "°C");

/** Watts in one mechanical horsepower (hp) and one metric horsepower (PS). */
const W_PER_HP = 745.69987158;
const W_PER_PS = 735.49875;

export const powerFromKw = (kw: number, unit: PowerUnit) =>
  unit === "hp" ? (kw * 1000) / W_PER_HP : unit === "ps" ? (kw * 1000) / W_PER_PS : kw;
export const powerLabel = (unit: PowerUnit) => (unit === "hp" ? "hp" : unit === "ps" ? "PS" : "kW");

export const torqueFromNm = (nm: number, unit: TorqueUnit) =>
  unit === "lbft" ? nm / 1.3558179483 : unit === "kgm" ? nm / 9.80665 : nm;
export const torqueLabel = (unit: TorqueUnit) => (unit === "lbft" ? "lb-ft" : unit === "kgm" ? "kgf·m" : "Nm");
/** Decimals that keep torque readable: kgf·m values are ~10× smaller than Nm. */
export const torqueDecimals = (unit: TorqueUnit) => (unit === "kgm" ? 1 : 0);

export const boostFromPsi = (psi: number, unit: BoostUnit) =>
  unit === "bar" ? psi * 0.0689475729 : unit === "kpa" ? psi * 6.89475729 : psi;
export const boostLabel = (unit: BoostUnit) => (unit === "bar" ? "bar" : unit === "kpa" ? "kPa" : "psi");
/** Decimals that keep boost readable: about 0.1 psi, 0.01 bar or 1 kPa. */
export const boostDecimals = (unit: BoostUnit) => (unit === "bar" ? 2 : unit === "kpa" ? 0 : 1);

export function formatDistance(metres: number | undefined, unit: SpeedUnit): string {
  if (!metres || metres < 0) return unit === "mph" ? "0.0 mi" : "0.0 km";
  return unit === "mph" ? `${(metres / 1609.344).toFixed(1)} mi` : `${(metres / 1000).toFixed(1)} km`;
}

/**
 * A route distance: metres (to 10 m) below 1 km, else km with one decimal; for mph users feet (to 50 ft) below
 * 0.1 mi, else miles with one decimal.
 */
export function formatRouteDistance(metres: number, unit: SpeedUnit): string {
  const m = Math.max(0, metres);
  if (unit === "mph") {
    const miles = m / 1609.344;
    return miles < 0.1 ? `${Math.round(m / 0.3048 / 50) * 50} ft` : `${miles.toFixed(1)} mi`;
  }
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;
}

/** Calendar date ("3 Dec 2026") from an ISO timestamp, or "--" when missing or invalid. */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "--";
  const d = dayjs(iso);
  return d.isValid() ? d.format("D MMM YYYY") : "--";
}

export const formatInt = (n: number | undefined) =>
  n === undefined || !Number.isFinite(n) ? "--" : Math.round(n).toLocaleString();

export const clamp01 = (n: number | undefined) => Math.min(1, Math.max(0, n ?? 0));

/**
 * Engine output as the game's own telemetry screen shows it: never below zero. Over UDP, power and torque go negative
 * under engine braking and boost under intake vacuum; shown, they look like errors and stretch the chart axes. Keeps
 * undefined / non-finite as undefined ("no data").
 */
export const nonNegative = (n: number | undefined) =>
  n === undefined || !Number.isFinite(n) ? undefined : Math.max(0, n);
