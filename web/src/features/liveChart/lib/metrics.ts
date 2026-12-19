import {
  boostDecimals,
  boostFromPsi,
  boostLabel,
  nonNegative,
  powerFromKw,
  powerLabel,
  speedLabel,
  torqueDecimals,
  torqueFromNm,
  torqueLabel,
} from "@/lib/format";
import type { Units } from "@/stores/settingsStore";
import type { TelemetryPacket } from "@/types/telemetry";

/** Values the Live chart can track, in card order. */
export const METRIC_IDS = ["power", "torque", "boost", "speed", "rpm", "throttle", "brake", "gear"] as const;
export type MetricId = (typeof METRIC_IDS)[number];

export const DEFAULT_METRICS: MetricId[] = ["power", "torque"];

export type MetricDefinition = {
  label: string;
  unit: (units: Units) => string;
  /** Line color per theme. Fixed per metric: it never changes with the selection. */
  color: { dark: string; light: string };
  /**
   * Axis text in the same hue, readable as small text (>= 4.5:1). The dark line colors already are; on the light theme
   * most line colors are too pale for text, so it gets a darker shade.
   */
  text: { dark: string; light: string };
  /** The value plotted and shown on the card, or null when the packet doesn't carry it (Sled-only formats). */
  read: (packet: TelemetryPacket, units: Units) => number | null;
  /** Card text for a value from `read`. */
  format: (value: number, units: Units) => string;
  /** The axis always spans at least [floor, minTop(units)] (in the shown unit); data outside widens it. */
  floor: number;
  minTop: (units: Units) => number;
  /** Discrete values (the gear): drawn as steps, with whole axis steps. */
  stepped?: boolean;
};

const imperial = (units: Units) => units.speed === "mph";
const fixed = (n: number) => () => n;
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
    unit: (u) => powerLabel(u.power),
    color: { light: "#257de0", dark: "#338ced" },
    text: { light: "#1d64b8", dark: "#338ced" },
    // Engine braking (negative power, torque) and vacuum (negative boost) show as 0, as in the game: see `nonNegative`.
    read: (p, u) => {
      const kw = nonNegative(p.derived.powerKw);
      return kw === undefined ? null : powerFromKw(kw, u.power);
    },
    format: int,
    floor: 0,
    minTop: fixed(100),
  },
  torque: {
    label: "Torque",
    unit: (u) => torqueLabel(u.torque),
    color: { light: "#f47230", dark: "#e76624" },
    text: { light: "#c2410c", dark: "#e76624" },
    read: (p, u) => {
      const nm = nonNegative(p.derived.torqueNm);
      return nm === undefined ? null : torqueFromNm(nm, u.torque);
    },
    format: (v, u) => v.toFixed(torqueDecimals(u.torque)),
    floor: 0,
    minTop: (u) => torqueFromNm(100, u.torque),
  },
  boost: {
    label: "Boost",
    unit: (u) => boostLabel(u.boost),
    color: { light: "#00b894", dark: "#00a888" },
    text: { light: "#047a62", dark: "#00a888" },
    read: (p, u) => {
      const psi = nonNegative(p.derived.boostPsi);
      return psi === undefined ? null : boostFromPsi(psi, u.boost);
    },
    format: (v, u) => v.toFixed(boostDecimals(u.boost)),
    floor: 0,
    minTop: (u) => boostFromPsi(4, u.boost),
  },
  speed: {
    label: "Speed",
    unit: (u) => speedLabel(u.speed),
    color: { light: "#f2a600", dark: "#d28e05" },
    text: { light: "#946200", dark: "#d28e05" },
    read: (p, u) => finite(imperial(u) ? p.derived.speedMph : p.derived.speedKmh),
    format: int,
    floor: 0,
    minTop: fixed(50),
  },
  rpm: {
    label: "RPM",
    unit: () => "", // the label says it
    color: { light: "#ee7fac", dark: "#e24d8b" },
    text: { light: "#c0306f", dark: "#e24d8b" },
    read: (p) => finite(p.currentEngineRpm),
    format: int,
    floor: 0,
    minTop: fixed(1000),
  },
  throttle: {
    label: "Throttle",
    unit: () => "%",
    color: { light: "#008a17", dark: "#0aac23" },
    text: { light: "#007514", dark: "#0aac23" },
    read: (p) => percent(p.derived.throttle),
    format: int,
    floor: 0,
    minTop: fixed(100),
  },
  brake: {
    label: "Brake",
    unit: () => "%",
    color: { light: "#ec4647", dark: "#eb6263" },
    text: { light: "#c62828", dark: "#eb6263" },
    read: (p) => percent(p.derived.brake),
    format: int,
    floor: 0,
    minTop: fixed(100),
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
    minTop: fixed(4),
    stepped: true,
  },
};
