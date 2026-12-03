import type { RecordKind } from "@/features/dragy/lib/records";
import { mpsToKmh, speedFromKmh } from "@/lib/format";
import type { SpeedUnit } from "@/stores/settingsStore";

/**
 * Card title for a timed target. The targets are always 60 and 100 mph (the saved records are 0-60 / 0-100 mph);
 * with km/h selected the label shows the same targets converted: 0-97 and 0-161 km/h.
 */
export function targetLabel(kind: RecordKind, unit: SpeedUnit): string {
  switch (kind) {
    case "zeroSixty":
      return unit === "mph" ? "0 - 60 mph" : "0 - 97 km/h";
    case "zeroHundred":
      return unit === "mph" ? "0 - 100 mph" : "0 - 161 km/h";
    case "quarterMile":
      return "Quarter mile";
    case "topSpeed":
      return "Top speed";
  }
}

/**
 * Seconds with two decimals ("3.21"), or "--". Rounds via whole milliseconds, so a run's time and the same time as
 * stored by the host (3 decimals) always show the same: 10.5047 and 10.505 are both "10.51" (toFixed would differ).
 */
export function formatSeconds(s: number | null | undefined): string {
  if (s === null || s === undefined || !Number.isFinite(s)) return "--";
  return (Math.round(Math.round(s * 1000) / 10) / 100).toFixed(2);
}

/** m/s in the chosen unit, whole numbers ("216"), or "--". */
export const formatSpeedMps = (mps: number | null | undefined, unit: SpeedUnit) =>
  mps === null || mps === undefined || !Number.isFinite(mps)
    ? "--"
    : String(Math.round(speedFromKmh(mpsToKmh(mps), unit)));

/**
 * Faded extra for a card title in km/h, explaining the converted target: "0–60 mph" next to "0–97 km/h", and the
 * quarter mile in metres. Undefined in mph, where the titles need no explanation.
 */
export function targetHint(kind: RecordKind, unit: SpeedUnit): string | undefined {
  if (unit === "mph") return undefined;
  switch (kind) {
    case "zeroSixty":
      return "0 - 60 mph";
    case "zeroHundred":
      return "0 - 100 mph";
    case "quarterMile":
      return "402 m";
    case "topSpeed":
      return undefined;
  }
}
