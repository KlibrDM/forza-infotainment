import { describe, expect, it } from "vitest";

import {
  applyTransform,
  computeCalibration,
  headingToImageDegrees,
  parseCalibration,
  serializeCalibration,
  type CalibrationData,
  type CalibrationPoint,
} from "./calibration";

/** Ground truth used to generate points: 0.5 px/m, rotated 30°, Z mirrored, offset. */
const truth = (x: number, z: number) => {
  const s = 0.5, r = Math.PI / 6;
  const zm = -z;
  return { x: s * (Math.cos(r) * x - Math.sin(r) * zm) + 1000, y: s * (Math.sin(r) * x + Math.cos(r) * zm) + 800 };
};

const pt = (id: string, x: number, z: number, noise = 0): CalibrationPoint => {
  const img = truth(x, z);
  return { id, world: { x, z }, image: { x: img.x + noise, y: img.y - noise } };
};

const data = (points: CalibrationPoint[], extra: Partial<CalibrationData> = {}): CalibrationData => ({
  version: 1,
  mapId: "test",
  points,
  method: "auto",
  mirror: true,
  headingOffsetDeg: 0,
  ...extra,
});

describe("computeCalibration", () => {
  it("returns null with fewer than 2 complete points", () => {
    expect(computeCalibration(data([pt("a", 0, 0)]))).toBeNull();
    expect(computeCalibration(data([pt("a", 0, 0), { id: "b", world: { x: 5, z: 5 }, image: null }]))).toBeNull();
  });

  it("solves an exact similarity from 2 points", () => {
    const result = computeCalibration(data([pt("a", 0, 0), pt("b", 1000, 400)]))!;
    expect(result.method).toBe("similarity");
    const p = applyTransform(result.transform, { x: -300, z: 2500 });
    const t = truth(-300, 2500);
    expect(p.x).toBeCloseTo(t.x, 6);
    expect(p.y).toBeCloseTo(t.y, 6);
  });

  it("2-point similarity depends on the mirror flag", () => {
    const pts = [pt("a", 0, 0), pt("b", 1000, 400)];
    const wrong = computeCalibration(data(pts, { mirror: false }))!;
    const p = applyTransform(wrong.transform, { x: -300, z: 2500 });
    expect(Math.hypot(p.x - truth(-300, 2500).x, p.y - truth(-300, 2500).y)).toBeGreaterThan(10);
  });

  it("solves affine from 3+ points regardless of mirror", () => {
    const result = computeCalibration(
      data([pt("a", 0, 0), pt("b", 1000, 400), pt("c", -800, 1500), pt("d", 200, -900)], { mirror: false }),
    )!;
    expect(result.method).toBe("affine");
    expect(result.rmsError).toBeLessThan(1e-6);
    const p = applyTransform(result.transform, { x: 4000, z: -3000 });
    expect(p.x).toBeCloseTo(truth(4000, -3000).x, 4);
  });

  it("reports residuals for noisy points", () => {
    const result = computeCalibration(
      data([pt("a", 0, 0, 3), pt("b", 1000, 400, -3), pt("c", -800, 1500, 3), pt("d", 200, -900, -3)]),
    )!;
    expect(result.rmsError).toBeGreaterThan(0);
    expect(Object.keys(result.residuals)).toHaveLength(4);
  });

  it("falls back to similarity for collinear points in auto mode", () => {
    const result = computeCalibration(data([pt("a", 0, 0), pt("b", 100, 100), pt("c", 200, 200)]))!;
    expect(result.method).toBe("similarity");
  });
});

describe("headingToImageDegrees", () => {
  it("points up for yaw 0 with a north-up mirrored map", () => {
    // Identity scale, Z mirrored: world +Z == image up.
    const t = { a: 1, b: 0, c: 0, d: 0, e: -1, f: 0 };
    expect(headingToImageDegrees(t, 0)).toBeCloseTo(0);
    expect(headingToImageDegrees(t, Math.PI / 2)).toBeCloseTo(90);
    expect(headingToImageDegrees(t, 0, 15)).toBeCloseTo(15);
  });
});

describe("serialization", () => {
  it("round-trips", () => {
    const original = data([pt("a", 0, 0), { id: "b", world: { x: 1, z: 2 }, image: null }]);
    expect(parseCalibration(serializeCalibration(original))).toEqual(original);
  });

  it("rejects foreign JSON", () => {
    expect(() => parseCalibration('{"hello":1}')).toThrow();
  });
});
