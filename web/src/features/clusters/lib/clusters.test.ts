import { describe, expect, it } from "vitest";

import {
  angleAt,
  arcPath,
  buildTicks,
  fractionOf,
  polar,
  polylinePath,
  roundedRectPath,
  valueAngle,
} from "@/features/clusters/lib/gauge";
import {
  DEFAULT_RPM_DIAL_MAX,
  gearLabel,
  labelStep,
  oilPressureFraction,
  redlineRpm,
  rpmDialMax,
  rpmLabelStep,
  speedDialMax,
} from "@/features/clusters/lib/scales";

const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 6);

describe("gauge geometry", () => {
  it("draws polylines", () => {
    const points = [
      { x: 0, y: 0 },
      { x: 1.23456, y: 2 },
    ];
    expect(polylinePath(points)).toBe("M 0 0 L 1.235 2");
    expect(polylinePath(points, true)).toBe("M 0 0 L 1.235 2 Z");
    expect(polylinePath([], true)).toBe("");
  });

  it("measures angles clockwise from 12 o'clock", () => {
    const up = polar(100, 100, 50, 0);
    close(up.x, 100);
    close(up.y, 50);
    const right = polar(100, 100, 50, 90);
    close(right.x, 150);
    close(right.y, 100);
    const left = polar(100, 100, 50, -90);
    close(left.x, 50);
    close(left.y, 100);
  });

  it("clamps fractions and handles empty ranges", () => {
    expect(fractionOf(50, 0, 100)).toBe(0.5);
    expect(fractionOf(-5, 0, 100)).toBe(0);
    expect(fractionOf(500, 0, 100)).toBe(1);
    expect(fractionOf(5, 10, 10)).toBe(0);
    expect(fractionOf(Number.NaN, 0, 10)).toBe(0);
  });

  it("maps values onto a sweep, also anticlockwise ones", () => {
    const sweep = { start: -135, end: 135 };
    expect(angleAt(sweep, 0.5)).toBe(0);
    expect(valueAngle(8000, 0, 8000, sweep)).toBe(135);
    expect(valueAngle(0, 0, 1, { start: 160, end: 90 })).toBe(160);
    expect(valueAngle(1, 0, 1, { start: 160, end: 90 })).toBe(90);
  });

  it("draws arcs with the right flags", () => {
    expect(arcPath(0, 0, 10, 0, 90)).toBe("M 0 -10 A 10 10 0 0 1 10 0");
    // More than half a turn: large-arc flag.
    expect(arcPath(0, 0, 10, -135, 135)).toContain(" 0 1 1 ");
    // Anticlockwise: sweep flag 0.
    expect(arcPath(0, 0, 10, 90, 0)).toBe("M 10 0 A 10 10 0 0 0 0 -10");
  });

  it("builds major and minor ticks without float drift", () => {
    const ticks = buildTicks(0, 1, 0.5, 5);
    expect(ticks).toHaveLength(11);
    expect(ticks.filter((t) => t.major).map((t) => t.value)).toEqual([0, 0.5, 1]);
    expect(ticks[3].value).toBe(0.3);
  });

  it("rounds only the corners asked for", () => {
    expect(roundedRectPath(0, 0, 100, 50, { tl: 10, tr: 10 })).toBe(
      "M 10 0 H 90 A 10 10 0 0 1 100 10 V 50 H 0 V 10 A 10 10 0 0 1 10 0 Z",
    );
    // Radii are capped at half the shorter side.
    expect(roundedRectPath(0, 0, 100, 20, { br: 50 })).toContain("A 10 10");
  });

  it("ends on the maximum when the range isn't whole steps", () => {
    expect(buildTicks(0, 250, 20).map((t) => t.value).slice(-2)).toEqual([240, 250]);
    expect(buildTicks(0, 0, 20)).toEqual([]);
  });
});

describe("cluster scales", () => {
  it("simulates oil pressure from the revs", () => {
    expect(oilPressureFraction(0, 800)).toBe(0);
    expect(oilPressureFraction(400, 800)).toBeCloseTo(0.125, 6);
    expect(oilPressureFraction(800, 800)).toBeCloseTo(0.25, 6);
    expect(oilPressureFraction(2150, 800)).toBeCloseTo(0.5, 6);
    expect(oilPressureFraction(3500, 800)).toBe(0.75);
    expect(oilPressureFraction(9000, 800)).toBe(0.75);
    expect(oilPressureFraction(800, undefined)).toBeCloseTo(0.25, 6);
    expect(oilPressureFraction(800, 0)).toBeCloseTo(0.25, 6);
    expect(oilPressureFraction(Number.NaN, 800)).toBe(0);
  });

  it("picks the speedometer scale by PI", () => {
    expect(speedDialMax(undefined, "kmh")).toBe(240);
    expect(speedDialMax(500, "kmh")).toBe(240);
    expect(speedDialMax(501, "kmh")).toBe(320);
    expect(speedDialMax(700, "kmh")).toBe(320);
    expect(speedDialMax(701, "kmh")).toBe(360);
    expect(speedDialMax(800, "kmh")).toBe(360);
    expect(speedDialMax(801, "kmh")).toBe(440);
    expect(speedDialMax(900, "kmh")).toBe(440);
    expect(speedDialMax(999, "kmh")).toBe(480);
    expect(speedDialMax(850, "mph")).toBe(280);
  });

  it("picks readable label steps", () => {
    expect(labelStep(240)).toBe(20);
    expect(labelStep(260)).toBe(20);
    expect(labelStep(300)).toBe(30);
    expect(labelStep(320)).toBe(40);
    expect(labelStep(360)).toBe(40);
    expect(labelStep(220)).toBe(20);
    expect(labelStep(440)).toBe(40);
    expect(labelStep(480)).toBe(40);
    expect(labelStep(160)).toBe(20);
    expect(labelStep(200)).toBe(20);
    expect(labelStep(280)).toBe(40);
    expect(labelStep(250)).toBe(25);
    expect(labelStep(0)).toBe(1);
  });

  it("ends a scale no step divides on an unlabelled minor tick", () => {
    expect(labelStep(380)).toBe(40);
    const ticks = buildTicks(0, 380, labelStep(380), 2);
    expect(ticks.at(-1)).toEqual({ value: 380, major: false });
    expect(ticks.filter((t) => t.major).at(-1)?.value).toBe(360);
  });

  it("rounds the rev counter up to the next 1000 rpm", () => {
    expect(rpmDialMax(7200)).toBe(8000);
    expect(rpmDialMax(8000)).toBe(8000);
    expect(rpmDialMax(0)).toBe(DEFAULT_RPM_DIAL_MAX);
    expect(rpmDialMax(undefined)).toBe(DEFAULT_RPM_DIAL_MAX);
    expect(rpmLabelStep(9000)).toBe(1000);
    expect(rpmLabelStep(18000)).toBe(2000);
  });

  it("starts the red zone at 90% of the maximum rpm", () => {
    expect(redlineRpm(7500)).toBe(6700);
    expect(redlineRpm(0)).toBeUndefined();
  });

  it("labels gears, with D for the auto gearbox", () => {
    expect(gearLabel(3, false)).toBe("3");
    expect(gearLabel(3, true)).toBe("D3");
    expect(gearLabel(10, false)).toBe("10");
    expect(gearLabel(0, true)).toBe("R");
    expect(gearLabel(11, true)).toBe("N");
    expect(gearLabel(15, false)).toBe("N");
    expect(gearLabel(undefined, true)).toBe("");
  });
});
