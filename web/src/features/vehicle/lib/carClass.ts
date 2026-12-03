/** Forza performance-class badge colors. */
export const CAR_CLASS_COLORS: Record<string, string> = {
  D: "#3dbbf3",
  C: "#f2cc2e",
  B: "#ff8c1a",
  A: "#ff4141",
  S1: "#a855f7",
  S2: "#2f6bff",
  R: "#ec4899", // FH6 class between S2 and X (colour not taken from the game)
  X: "#22c55e",
};

/** Badge colors while there is no live car (paused / no data). */
export const NO_CLASS_COLOR = "#d4d4d8";
export const NO_CLASS_TEXT_COLOR = "#3f3f46";

export const classColor = (cls: string | undefined) => (cls && CAR_CLASS_COLORS[cls]) || "#71717a";

/** Forza Horizon 6 performance classes by PI: the highest PI of each class, lowest class first. */
const FH6_CLASS_MAX_PI: [cls: string, maxPi: number][] = [
  ["D", 400],
  ["C", 500],
  ["B", 600],
  ["A", 700],
  ["S1", 800],
  ["S2", 900],
  ["R", 998],
  ["X", 999],
];

/** Performance class for a PI (Forza Horizon 6 ranges). Undefined for a PI of 0 or less, or above 999. */
export function classFromPi(pi: number): string | undefined {
  if (!(pi > 0)) return undefined;
  return FH6_CLASS_MAX_PI.find(([, max]) => pi <= max)?.[0];
}
