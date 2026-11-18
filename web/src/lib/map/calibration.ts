/**
 * Map calibration math: converts Forza world coordinates (metres, X/Z ground
 * plane) to map image pixels (x right, y down).
 *
 * Calibration = a list of reference points where both the world position (read
 * from live telemetry) and the image pixel (clicked on the map) are known.
 *
 * - similarity: uniform scale + rotation + translation (+ optional mirror).
 *   Needs >= 2 points. Best for a correctly proportioned map image.
 * - affine: also absorbs non-uniform scale / skew. Needs >= 3 non-collinear points.
 * - auto: similarity for 2 points, affine for 3+.
 *
 * With more points than the minimum, a least-squares fit is used and the
 * per-point residual error (px) shows how good the calibration is.
 */

export type WorldPoint = { x: number; z: number };
export type ImagePoint = { x: number; y: number };

export type CalibrationPoint = {
  id: string;
  label?: string;
  world: WorldPoint;
  /** null until the user clicks the matching spot on the map. */
  image: ImagePoint | null;
};

export type CalibrationMethod = "auto" | "similarity" | "affine";

export type CalibrationData = {
  version: 1;
  /** Calibrations belong to one specific map image. */
  mapId: string;
  points: CalibrationPoint[];
  method: CalibrationMethod;
  /** Flip the world Z axis (similarity only). Forza Z points "north", image Y points down. */
  mirror: boolean;
  /** Extra rotation applied to the car arrow, in degrees. */
  headingOffsetDeg: number;
};

/** px = a*x + b*z + c ; py = d*x + e*z + f */
export type AffineTransform = { a: number; b: number; c: number; d: number; e: number; f: number };

export type CalibrationResult = {
  transform: AffineTransform;
  method: "similarity" | "affine";
  /** Root-mean-square error over all complete points, in image pixels. */
  rmsError: number;
  residuals: Record<string, number>;
  usedPoints: number;
};

type CompletePoint = CalibrationPoint & { image: ImagePoint };

export const isComplete = (p: CalibrationPoint): p is CompletePoint => p.image !== null;

export function applyTransform(t: AffineTransform, w: WorldPoint): ImagePoint {
  return { x: t.a * w.x + t.b * w.z + t.c, y: t.d * w.x + t.e * w.z + t.f };
}

/** Least-squares similarity fit using complex numbers (w -> s*w + t). */
export function solveSimilarity(points: CompletePoint[], mirror: boolean): AffineTransform | null {
  if (points.length < 2) return null;
  const m = mirror ? -1 : 1;
  const n = points.length;

  let wx = 0, wz = 0, px = 0, py = 0;
  for (const p of points) {
    wx += p.world.x; wz += m * p.world.z; px += p.image.x; py += p.image.y;
  }
  wx /= n; wz /= n; px /= n; py /= n;

  // s = sum(conj(w_c) * p_c) / sum(|w_c|^2)
  let num_r = 0, num_i = 0, den = 0;
  for (const p of points) {
    const ar = p.world.x - wx, ai = m * p.world.z - wz;
    const br = p.image.x - px, bi = p.image.y - py;
    num_r += ar * br + ai * bi;
    num_i += ar * bi - ai * br;
    den += ar * ar + ai * ai;
  }
  if (den < 1e-9) return null; // all world points identical

  const sr = num_r / den, si = num_i / den;
  const tr = px - (sr * wx - si * wz);
  const ti = py - (si * wx + sr * wz);
  return { a: sr, b: -si * m, c: tr, d: si, e: sr * m, f: ti };
}

/** Least-squares affine fit (normal equations, solved with Cramer's rule). */
export function solveAffine(points: CompletePoint[]): AffineTransform | null {
  if (points.length < 3) return null;
  let sxx = 0, sxz = 0, sx = 0, szz = 0, sz = 0;
  let sxu = 0, szu = 0, su = 0, sxv = 0, szv = 0, sv = 0;
  for (const { world: w, image: i } of points) {
    sxx += w.x * w.x; sxz += w.x * w.z; sx += w.x;
    szz += w.z * w.z; sz += w.z;
    sxu += w.x * i.x; szu += w.z * i.x; su += i.x;
    sxv += w.x * i.y; szv += w.z * i.y; sv += i.y;
  }
  const n = points.length;
  const M = [
    [sxx, sxz, sx],
    [sxz, szz, sz],
    [sx, sz, n],
  ];
  const det3 = (m: number[][]) =>
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);

  const det = det3(M);
  // Scale-aware degeneracy check (collinear or coincident points).
  const scale = Math.max(1, sxx + szz) ** 2 * n;
  if (Math.abs(det) < scale * 1e-12) return null;

  const solve = (rhs: number[]) =>
    [0, 1, 2].map((col) => det3(M.map((row, r) => row.map((v, c) => (c === col ? rhs[r] : v)))) / det);

  const [a, b, c] = solve([sxu, szu, su]);
  const [d, e, f] = solve([sxv, szv, sv]);
  return { a, b, c, d, e, f };
}

export function computeCalibration(data: CalibrationData): CalibrationResult | null {
  const points = data.points.filter(isComplete);
  const wantAffine = data.method === "affine" || (data.method === "auto" && points.length >= 3);

  let method: CalibrationResult["method"] = "similarity";
  let transform: AffineTransform | null = null;
  if (wantAffine) {
    transform = solveAffine(points);
    method = "affine";
  }
  if (!transform && data.method !== "affine") {
    transform = solveSimilarity(points, data.mirror);
    method = "similarity";
  }
  if (!transform) return null;

  const residuals: Record<string, number> = {};
  let sumSq = 0;
  for (const p of points) {
    const projected = applyTransform(transform, p.world);
    const err = Math.hypot(projected.x - p.image.x, projected.y - p.image.y);
    residuals[p.id] = err;
    sumSq += err * err;
  }
  return { transform, method, rmsError: Math.sqrt(sumSq / points.length), residuals, usedPoints: points.length };
}

/**
 * Car heading on the map as a CSS rotation (degrees, clockwise, 0 = up).
 * Forza yaw: forward vector is (sin(yaw), cos(yaw)) on the X/Z plane.
 */
export function headingToImageDegrees(t: AffineTransform, yaw: number, offsetDeg = 0): number {
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const dx = t.a * fx + t.b * fz;
  const dy = t.d * fx + t.e * fz;
  return (Math.atan2(dx, -dy) * 180) / Math.PI + offsetDeg;
}

/** Image metres-per-pixel along X, handy for showing map scale. */
export const pixelsPerMetre = (t: AffineTransform) => Math.sqrt(Math.abs(t.a * t.e - t.b * t.d));

// ----------------------------------------------------------- import / export
export function serializeCalibration(data: CalibrationData): string {
  return JSON.stringify(data, null, 2);
}

export function parseCalibration(json: string): CalibrationData {
  const raw = JSON.parse(json) as Partial<CalibrationData>;
  if (raw.version !== 1 || typeof raw.mapId !== "string" || !Array.isArray(raw.points)) {
    throw new Error("Not a calibration file (expected version 1 with mapId and points).");
  }
  const num = (v: unknown) => {
    if (typeof v !== "number" || !Number.isFinite(v)) throw new Error("Invalid number in calibration points.");
    return v;
  };
  const points: CalibrationPoint[] = raw.points.map((p, index) => ({
    id: typeof p.id === "string" ? p.id : `p${index + 1}`,
    label: typeof p.label === "string" ? p.label : undefined,
    world: { x: num(p.world?.x), z: num(p.world?.z) },
    image: p.image ? { x: num(p.image.x), y: num(p.image.y) } : null,
  }));
  return {
    version: 1,
    mapId: raw.mapId,
    points,
    method: raw.method === "similarity" || raw.method === "affine" ? raw.method : "auto",
    mirror: raw.mirror ?? true,
    headingOffsetDeg: typeof raw.headingOffsetDeg === "number" ? raw.headingOffsetDeg : 0,
  };
}
