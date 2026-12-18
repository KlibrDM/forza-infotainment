import { describe, expect, it } from "vitest";

import { buildOutline, lengthsBetween, nearestLength, outlineAt, outlinePoints, smoothedAt, smoothPath } from "@/features/clusters/lib/outline";

const close = (a: number, b: number, digits = 6) => expect(a).toBeCloseTo(b, digits);

// An L: right along the top, then down. Traced clockwise on screen, so the normals point inwards (down, then left).
// Normals are blended between points, so the corner's is diagonal.
const L = buildOutline([
  { x: 0, y: 0 },
  { x: 5, y: 0 },
  { x: 10, y: 0 },
  { x: 10, y: 10 },
]);

describe("outline", () => {
  it("measures arc lengths", () => {
    expect(L.lengths).toEqual([0, 5, 10, 20]);
    expect(L.length).toBe(20);
  });

  it("finds points and right-hand normals by arc length", () => {
    const top = outlineAt(L, 4);
    close(top.point.x, 4);
    close(top.point.y, 0);
    close(top.normal.x, 0);
    close(top.normal.y, 1);
    const side = outlineAt(L, 18);
    close(side.point.x, 10);
    close(side.point.y, 8);
    close(side.normal.x, -1, 1);
    // Clamped to the ends.
    expect(outlineAt(L, -5).point).toEqual({ x: 0, y: 0 });
    expect(outlineAt(L, 99).point).toEqual({ x: 10, y: 10 });
  });

  it("offsets points along the normal, either way round", () => {
    const inside = outlinePoints(L, 1, 4, 3);
    expect(inside.map((p) => [p.x, p.y])).toEqual([
      [1, 3],
      [4, 3],
    ]);
    const back = outlinePoints(L, 15, 5);
    expect(back.map((p) => [p.x, p.y])).toEqual([
      [10, 5],
      [10, 0],
      [5, 0],
    ]);
    expect(outlinePoints(L, 6, 9).map((p) => [p.x, p.y])).toEqual([
      [6, 0],
      [9, 0],
    ]);
    const tapered = outlinePoints(L, 0, 4, (s) => s);
    close(tapered[1].y, 4);
  });

  it("smooths the outline before offsetting, rounding its corners off", () => {
    // On a straight stretch smoothing changes nothing.
    const straight = smoothedAt(L, 2.5, 2);
    close(straight.point.x, 2.5);
    close(straight.point.y, 0);
    close(straight.normal.y, 1);
    // At the corner it cuts inside, with a normal between the two sides'.
    const corner = smoothedAt(L, 10, 3);
    expect(corner.point.x).toBeLessThan(10);
    expect(corner.point.y).toBeGreaterThan(0);
    expect(corner.normal.x).toBeLessThan(0);
    expect(corner.normal.y).toBeGreaterThan(0);
    const inside = outlinePoints(L, 10, 10, 4, 3)[0];
    expect(Math.hypot(inside.x - 10, inside.y)).toBeGreaterThan(4);
  });

  it("lists the arc lengths between two points, either way round", () => {
    expect(lengthsBetween(L, 2, 12)).toEqual([2, 5, 10, 12]);
    expect(lengthsBetween(L, 12, 2)).toEqual([12, 10, 5, 2]);
    expect(lengthsBetween(L, -3, 4)).toEqual([0, 4]);
  });

  it("finds the nearest arc length", () => {
    close(nearestLength(L, { x: 3, y: -2 }), 3);
    close(nearestLength(L, { x: 14, y: 7 }), 17);
  });

  it("smooths through every control point", () => {
    const controls = [
      { x: 0, y: 0 },
      { x: 5, y: 5 },
      { x: 10, y: 0 },
    ];
    const path = smoothPath(controls, 4);
    expect(path).toHaveLength(9);
    expect(path[0]).toEqual(controls[0]);
    close(path[4].x, 5);
    close(path[4].y, 5);
    expect(path[8]).toEqual(controls[2]);
    // Collinear control points stay on their line.
    expect(smoothPath([{ x: 0, y: 1 }, { x: 4, y: 1 }, { x: 8, y: 1 }], 3).every((p) => Math.abs(p.y - 1) < 1e-9)).toBe(true);
  });
});
