import { nonNegative } from "@/lib/format";
import type { SpeedUnit } from "@/stores/settingsStore";
import type { TelemetryPacket } from "@/types/telemetry";

/** Values the Live chart can track, in card order. */
export const METRIC_IDS = ["power", "torque", "boost", "speed", "rpm", "throttle", "brake", "gear"] as const;
export type MetricId = (typeof METRIC_IDS)[number];

export const DEFAULT_METRICS: MetricId[] = ["power", "torque"];

export type MetricDefinition = {
  label: string;
  unit: (speedUnit: SpeedUnit) => string;
  /** Line color per theme. Fixed per metric: it never changes with the selection. */
  color: { dark: string; light: string };
  /**
   * Axis text in the same hue, readable as small text (>= 4.5:1). The dark line colors already are; on the light theme
   * most line colors are too pale for text, so it gets a darker shade.
   */
  text: { dark: string; light: string };
  /** The value plotted and shown on the card, or null when the packet doesn't carry it (Sled-only formats). */
  read: (packet: TelemetryPacket, speedUnit: SpeedUnit) => number | null;
  /** Card text for a value from `read`. */
  format: (value: number) => string;
  /** The axis always spans at least [floor, minTop]; data outside widens it. */
  floor: number;
  minTop: number;
  /** Discrete values (the gear): drawn as steps, with whole axis steps. */
  stepped?: boolean;
};

const imperial = (unit: SpeedUnit) => unit === "mph";
const finite = (n: number | undefined) => (n !== undefined && Number.isFinite(n) ? n : null);
const percent = (n: number | undefined) => (n !== undefined && Number.isFinite(n) ? n * 100 : null);
const int = (n: number) => Math.round(n).toLocaleString();

/**
 * Colors are the validated categorical palette of the data-viz guidelines, in its slot order (blue, orange, aqua,
 * yellow, magenta, green, violet, red), with a step for each theme. Brake keeps red and throttle green.
 */
export const METRICS: Record<MetricId, MetricDefinition> = {
  power: {
    label: "Power",
    unit: (u) => (imperial(u) ? "hp" : "kW"),
    color: { light: "#257de0", dark: "#338ced" },
    text: { light: "#1d64b8", dark: "#338ced" },
    // Engine braking (negative power, torque) and vacuum (negative boost) show as 0, as in the game: see `nonNegative`.
    read: (p, u) => finite(nonNegative(imperial(u) ? p.derived.powerHp : p.derived.powerKw)),
    format: int,
    floor: 0,
    minTop: 100,
  },
  torque: {
    label: "Torque",
    unit: () => "Nm",
    color: { light: "#f47230", dark: "#e76624" },
    text: { light: "#c2410c", dark: "#e76624" },
    read: (p) => finite(nonNegative(p.derived.torqueNm)),
    format: int,
    floor: 0,
    minTop: 100,
  },
  boost: {
    label: "Boost",
    unit: () => "psi",
    color: { light: "#00b894", dark: "#00a888" },
    text: { light: "#047a62", dark: "#00a888" },
    read: (p) => finite(nonNegative(p.derived.boostPsi)),
    format: (v) => v.toFixed(1),
    floor: 0,
    minTop: 4,
  },
  speed: {
    label: "Speed",
    unit: (u) => (imperial(u) ? "mph" : "km/h"),
    color: { light: "#f2a600", dark: "#d28e05" },
    text: { light: "#946200", dark: "#d28e05" },
    read: (p, u) => finite(imperial(u) ? p.derived.speedMph : p.derived.speedKmh),
    format: int,
    floor: 0,
    minTop: 50,
  },
  rpm: {
    label: "RPM",
    unit: () => "", // the label says it
    color: { light: "#ee7fac", dark: "#e24d8b" },
    text: { light: "#c0306f", dark: "#e24d8b" },
    read: (p) => finite(p.currentEngineRpm),
    format: int,
    floor: 0,
    minTop: 1000,
  },
  throttle: {
    label: "Throttle",
    unit: () => "%",
    color: { light: "#008a17", dark: "#0aac23" },
    text: { light: "#007514", dark: "#0aac23" },
    read: (p) => percent(p.derived.throttle),
    format: int,
    floor: 0,
    minTop: 100,
  },
  brake: {
    label: "Brake",
    unit: () => "%",
    color: { light: "#ec4647", dark: "#eb6263" },
    text: { light: "#c62828", dark: "#eb6263" },
    read: (p) => percent(p.derived.brake),
    format: int,
    floor: 0,
    minTop: 100,
  },
  gear: {
    label: "Gear",
    unit: () => "",
    color: { light: "#6a4ce2", dark: "#9887ef" },
    text: { light: "#5b3fd1", dark: "#9887ef" },
    // Forza sends 0 for reverse and 11+ for neutral: plotted as -1 and 0.
    read: (p) => (p.gear === undefined ? null : p.gear === 0 ? -1 : p.gear >= 11 ? 0 : p.gear),
    format: (v) => (v < 0 ? "R" : v === 0 ? "N" : String(v)),
    floor: 0,
    minTop: 4,
    stepped: true,
  },
};
