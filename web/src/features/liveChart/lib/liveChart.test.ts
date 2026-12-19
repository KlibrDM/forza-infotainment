import { describe, expect, it } from "vitest";

import { AXIS_DIVISIONS, axisRange, axisSplits, formatAxisValue, niceStep } from "@/features/liveChart/lib/axisRange";
import { METRIC_IDS, METRICS } from "@/features/liveChart/lib/metrics";
import { GAP_S, HISTORY_S, SampleWindow } from "@/features/liveChart/lib/sampleWindow";
import { type ChartRate, SampleGate } from "@/features/liveChart/lib/sampling";
import type { Units } from "@/stores/settingsStore";
import type { TelemetryPacket } from "@/types/telemetry";

describe("niceStep", () => {
  it("rounds up to a readable step", () => {
    expect(niceStep(78)).toBe(80);
    expect(niceStep(1950)).toBe(2000);
    expect(niceStep(25)).toBe(25);
    expect(niceStep(1.2)).toBe(1.5);
    expect(niceStep(9)).toBe(10);
  });

  it("keeps whole steps when asked", () => {
    expect(niceStep(1.5, true)).toBe(2);
    expect(niceStep(0.3, true)).toBe(1);
    expect(niceStep(2.5, true)).toBe(3);
  });

  it("falls back to 1 for nothing to span", () => {
    expect(niceStep(0)).toBe(1);
    expect(niceStep(Number.NaN)).toBe(1);
  });
});

describe("axisRange", () => {
  it("covers the data with four readable steps from the floor", () => {
    expect(axisRange(0, 312, 0, 100)).toEqual({ min: 0, max: 320, step: 80 });
    expect(axisRange(800, 7800, 0, 1000)).toEqual({ min: 0, max: 8000, step: 2000 });
  });

  it("keeps the minimum span for small or missing data", () => {
    expect(axisRange(0, 0, 0, 100)).toEqual({ min: 0, max: 100, step: 25 });
    expect(axisRange(null, null, 0, 4)).toEqual({ min: 0, max: 4, step: 1 });
    expect(axisRange(null, null, 0, 5)).toEqual({ min: 0, max: 6, step: 1.5 });
  });

  it("extends below zero for negative values", () => {
    const range = axisRange(-11.2, 18, 0, 4);
    expect(range.min).toBeLessThanOrEqual(-11.2);
    expect(range.max).toBeGreaterThanOrEqual(18);
    expect(range.max - range.min).toBeCloseTo(range.step * AXIS_DIVISIONS);
    expect(range.min % range.step).toBeCloseTo(0);
  });

  it("uses whole steps for the gear, reverse included", () => {
    expect(axisRange(1, 6, 0, 4, true)).toEqual({ min: 0, max: 8, step: 2 });
    expect(axisRange(-1, 6, 0, 4, true)).toEqual({ min: -2, max: 6, step: 2 });
  });

  it("does not move while the data stays inside it", () => {
    expect(axisRange(0, 250, 0, 50)).toEqual(axisRange(0, 300, 0, 50));
  });

  it("gives the axis splits bottom to top", () => {
    expect(axisSplits({ min: 0, max: 8000, step: 2000 })).toEqual([0, 2000, 4000, 6000, 8000]);
    expect(axisSplits({ min: -0.3, max: 0.9, step: 0.3 })).toEqual([-0.3, 0, 0.3, 0.6, 0.9]);
  });
});

describe("formatAxisValue", () => {
  it("prints compact labels", () => {
    expect(formatAxisValue(8000, 2000)).toBe("8000");
    expect(formatAxisValue(12000, 4000)).toBe("12k");
    expect(formatAxisValue(1.5, 1.5)).toBe("1.5");
    expect(formatAxisValue(3, 1.5)).toBe("3");
    expect(formatAxisValue(0.30000000000000004, 0.1)).toBe("0.3");
  });
});

describe("SampleGate", () => {
  /** How many of the given packet times get through. */
  const passed = (times: number[], rate: ChartRate) => {
    const gate = new SampleGate();
    return times.filter((t) => gate.take(t, rate)).length;
  };
  /** Ten seconds of 60 Hz packets, alternately 4 ms early and late (jitter). */
  const jittery = Array.from({ length: 600 }, (_, i) => (i * 1000) / 60 + (i % 2 ? -4 : 4));
  /** Samples per second over the run, give or take the one slot at the end. */
  const expectRate = (count: number, rate: number) => expect(Math.abs(count - rate * 10)).toBeLessThanOrEqual(1);

  it("keeps every jittery 60 Hz packet at 60", () => {
    expect(passed(jittery, 60)).toBe(600);
  });

  it("thins 60 Hz packets to 30 and 20 per second", () => {
    expectRate(passed(jittery, 30), 30);
    expectRate(passed(jittery, 20), 20);
  });

  it("caps faster packets at the rate", () => {
    const fast = Array.from({ length: 1650 }, (_, i) => (i * 1000) / 165);
    expectRate(passed(fast, 60), 60);
  });

  it("restarts the schedule after a pause instead of catching up", () => {
    const gate = new SampleGate();
    expect(gate.take(0, 20)).toBe(true);
    expect(gate.take(5000, 20)).toBe(true);
    expect(gate.take(5010, 20)).toBe(false);
    expect(gate.take(5050, 20)).toBe(true);
  });
});

describe("SampleWindow", () => {
  it("appends rows in time order and ignores time going backwards", () => {
    const w = new SampleWindow(2);
    w.push(1, [10, 20]);
    w.push(1.1, [11, null]);
    w.push(1.05, [99, 99]);
    expect(w.time).toEqual([1, 1.1]);
    expect(w.series).toEqual([
      [10, 11],
      [20, null],
    ]);
    expect(w.last).toBe(1.1);
  });

  it("breaks the lines after a pause", () => {
    const w = new SampleWindow(1);
    w.push(1, [1]);
    w.push(1 + GAP_S + 1, [2]);
    expect(w.time).toHaveLength(3);
    expect(w.series[0]).toEqual([1, null, 2]);
  });

  it("drops samples older than the history, keeping one before it", () => {
    const w = new SampleWindow(1);
    for (let i = 0; i <= 60 * (HISTORY_S + 10); i++) w.push(i / 60, [i]);
    const cutoff = (w.last ?? 0) - HISTORY_S;
    expect(w.time[0]).toBeLessThan(cutoff);
    // Trimmed in batches: at most one batch plus the kept sample sits before the window.
    expect(w.time.filter((t) => t < cutoff).length).toBeLessThanOrEqual(31);
    expect(w.series[0]).toHaveLength(w.length);
  });

  it("keeps the same arrays when trimming and clearing", () => {
    const w = new SampleWindow(1);
    const { time } = w;
    const column = w.series[0];
    for (let i = 0; i <= 60 * (HISTORY_S + 10); i++) w.push(i / 60, [i]);
    w.clear();
    expect(w.time).toBe(time);
    expect(w.series[0]).toBe(column);
    expect(w.length).toBe(0);
  });
});

describe("metrics", () => {
  const packet = {
    currentEngineRpm: 6500,
    gear: 0,
    derived: {
      powerKw: 200,
      powerHp: 268.2,
      torqueNm: 420,
      boostPsi: -3.2,
      speedKmh: 160,
      speedMph: 99.4,
      throttle: 0.5,
      brake: 0,
    },
  } as unknown as TelemetryPacket;

  const metric: Units = { speed: "kmh", power: "kw", torque: "nm", boost: "psi" };
  const imperial: Units = { speed: "mph", power: "hp", torque: "lbft", boost: "bar" };

  it("reads values in the chosen units", () => {
    expect(METRICS.power.read(packet, metric)).toBe(200);
    expect(METRICS.power.read(packet, imperial)).toBeCloseTo(268.2, 1);
    expect(METRICS.power.read(packet, { ...metric, power: "ps" })).toBeCloseTo(271.9, 1);
    expect(METRICS.torque.read(packet, imperial)).toBeCloseTo(309.8, 1);
    expect(METRICS.speed.read(packet, imperial)).toBe(99.4);
    expect(METRICS.throttle.read(packet, metric)).toBe(50);
    const boosted = { ...packet, derived: { ...packet.derived, boostPsi: 14.5 } };
    expect(METRICS.boost.read(boosted, imperial)).toBeCloseTo(1.0, 2);
  });

  it("labels, formats and scales values in the chosen units", () => {
    expect(METRICS.power.unit(metric)).toBe("kW");
    expect(METRICS.power.unit(imperial)).toBe("hp");
    expect(METRICS.torque.unit(imperial)).toBe("lb-ft");
    expect(METRICS.boost.unit(imperial)).toBe("bar");
    expect(METRICS.boost.format(1.234, imperial)).toBe("1.23");
    expect(METRICS.boost.format(1.234, metric)).toBe("1.2");
    expect(METRICS.boost.minTop(metric)).toBe(4);
    expect(METRICS.boost.minTop(imperial)).toBeCloseTo(0.28, 2);
    expect(METRICS.torque.minTop({ ...metric, torque: "kgm" })).toBeCloseTo(10.2, 1);
  });

  it("shows engine braking and vacuum as 0", () => {
    expect(METRICS.boost.read(packet, metric)).toBe(0);
    expect(METRICS.boost.read(packet, imperial)).toBe(0);
    const braking = { ...packet, derived: { ...packet.derived, powerKw: -42, powerHp: -56, torqueNm: -120 } };
    expect(METRICS.power.read(braking, metric)).toBe(0);
    expect(METRICS.power.read(braking, imperial)).toBe(0);
    expect(METRICS.torque.read(braking, imperial)).toBe(0);
  });

  it("plots reverse and neutral below the first gear", () => {
    expect(METRICS.gear.read(packet, metric)).toBe(-1);
    expect(METRICS.gear.read({ ...packet, gear: 11 }, metric)).toBe(0);
    expect(METRICS.gear.read({ ...packet, gear: 3 }, metric)).toBe(3);
    expect(METRICS.gear.format(-1, metric)).toBe("R");
  });

  it("gives null for values a Sled packet doesn't carry", () => {
    const sled = { currentEngineRpm: 1000, derived: { speedKmh: 10, speedMph: 6 } } as unknown as TelemetryPacket;
    expect(METRICS.power.read(sled, metric)).toBeNull();
    expect(METRICS.torque.read(sled, imperial)).toBeNull();
    expect(METRICS.boost.read(sled, imperial)).toBeNull();
    expect(METRICS.gear.read(sled, metric)).toBeNull();
  });

  it("gives every metric its own line and text color in both themes", () => {
    for (const theme of ["dark", "light"] as const) {
      for (const kind of ["color", "text"] as const) {
        const colors = METRIC_IDS.map((id) => METRICS[id][kind][theme]);
        expect(new Set(colors).size).toBe(METRIC_IDS.length);
      }
    }
  });
});
