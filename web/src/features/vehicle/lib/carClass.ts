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

export const classColor = (cls: string | undefined) => (cls && CAR_CLASS_COLORS[cls]) || "#71717a";

/** Tyre temperature (°C) to a color: cold blue -> optimal green -> hot red. */
export function tireTempColor(celsius: number | undefined): string {
  if (celsius === undefined || !Number.isFinite(celsius)) return "var(--muted-foreground)";
  if (celsius < 55) return "#3b82f6";
  if (celsius < 75) return "#22d3ee";
  if (celsius < 100) return "#22c55e";
  if (celsius < 115) return "#f59e0b";
  return "#ef4444";
}
