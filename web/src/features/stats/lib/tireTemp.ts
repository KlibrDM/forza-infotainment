/** Tyre temperature (°C) to a color: cold blue -> optimal green -> hot red. */
export function tireTempColor(celsius: number | undefined): string {
  if (celsius === undefined || !Number.isFinite(celsius)) return "var(--muted-foreground)";
  if (celsius < 55) return "#3b82f6";
  if (celsius < 75) return "#22d3ee";
  if (celsius < 100) return "#22c55e";
  if (celsius < 115) return "#f59e0b";
  return "#ef4444";
}
