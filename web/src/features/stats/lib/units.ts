/** Standard gravity, m/s². */
export const G = 9.80665;

/** Acceleration (m/s²) to g, or undefined when unknown. */
export const toG = (ms2: number | undefined) =>
  ms2 === undefined || !Number.isFinite(ms2) ? undefined : ms2 / G;

export const radToDeg = (rad: number | undefined) =>
  rad === undefined || !Number.isFinite(rad) ? undefined : (rad * 180) / Math.PI;

/** Fixed-decimal number or "--" when unknown. Avoids "-0.00". */
export function formatFixed(n: number | undefined, digits: number): string {
  if (n === undefined || !Number.isFinite(n)) return "--";
  const s = n.toFixed(digits);
  return Number(s) === 0 ? (0).toFixed(digits) : s;
}

/** Signed fixed-decimal number ("+0.42", "-1.10"). */
export function formatSigned(n: number | undefined, digits: number): string {
  const s = formatFixed(n, digits);
  return s !== "--" && !s.startsWith("-") && Number(s) !== 0 ? `+${s}` : s;
}
