import dayjs from "dayjs";
import duration from "dayjs/plugin/duration";

import type { SpeedUnit, TempUnit } from "@/stores/settingsStore";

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

export function formatDistance(metres: number | undefined, unit: SpeedUnit): string {
  if (!metres || metres < 0) return unit === "mph" ? "0.0 mi" : "0.0 km";
  return unit === "mph" ? `${(metres / 1609.344).toFixed(1)} mi` : `${(metres / 1000).toFixed(1)} km`;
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
