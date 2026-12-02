/** Forza performance-class badge colors. */
export const CAR_CLASS_COLORS: Record<string, string> = {
  D: "#3dbbf3",
  C: "#f2cc2e",
  B: "#ff8c1a",
  A: "#ff4141",
  S1: "#a855f7",
  S2: "#2f6bff",
  X: "#22c55e",
};

/** Badge colors while there is no live car (paused / no data). */
export const NO_CLASS_COLOR = "#d4d4d8";
export const NO_CLASS_TEXT_COLOR = "#3f3f46";

export const classColor = (cls: string | undefined) => (cls && CAR_CLASS_COLORS[cls]) || "#71717a";
