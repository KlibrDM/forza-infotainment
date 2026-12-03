import { describe, expect, it } from "vitest";

import type { DragyRun } from "@/features/dragy/lib/dragyRun";
import { dueCandidates, isRecord, recordCandidates, type RecordCandidate } from "@/features/dragy/lib/records";
import type { CarStats } from "@/types/cars";

const run: DragyRun = {
  id: 4,
  ordinal: 3001,
  rating: 850,
  startT: 0,
  elapsed: 12,
  distanceM: 402.336,
  timing: true,
  zeroSixty: { time: 3.21049, reachedAt: 10 },
  zeroHundred: null,
  quarterMile: { time: 11.5, speedMps: 60.1234, reachedAt: 12 },
  topSpeed: { speedMps: 70.0004, changedAt: 15, anchorMps: 70 },
  stillSince: null,
};

const best = (patch: Partial<CarStats>): CarStats => ({
  rating: 850,
  topSpeedMps: null,
  zeroSixtyTime: null,
  zeroHundredTime: null,
  quarterMileTime: null,
  quarterMileSpeedMps: null,
  createdAt: "2026-12-01T10:00:00+00:00",
  updatedAt: "2026-12-01T10:00:00+00:00",
  ...patch,
});

const candidate = (kind: RecordCandidate["kind"]) => recordCandidates(run).find((c) => c.kind === kind)!;

describe("recordCandidates", () => {
  it("lists reached results, rounded like the host stores them", () => {
    expect(recordCandidates(run).map((c) => [c.kind, c.mark, c.update])).toEqual([
      ["zeroSixty", 10, { zeroSixtyTime: 3.21 }],
      ["quarterMile", 12, { quarterMileTime: 11.5, quarterMileSpeedMps: 60.123 }],
      ["topSpeed", 15, { topSpeedMps: 70 }],
    ]);
  });
});

describe("isRecord", () => {
  it("treats anything as a record when nothing is saved", () => {
    expect(isRecord(candidate("zeroSixty"), undefined)).toBe(true);
    expect(isRecord(candidate("topSpeed"), best({}))).toBe(true);
  });

  it("needs a lower time or a higher speed", () => {
    expect(isRecord(candidate("zeroSixty"), best({ zeroSixtyTime: 3.3 }))).toBe(true);
    expect(isRecord(candidate("zeroSixty"), best({ zeroSixtyTime: 3.21 }))).toBe(false); // equal is not better
    expect(isRecord(candidate("zeroSixty"), best({ zeroSixtyTime: 3.1 }))).toBe(false);
    expect(isRecord(candidate("topSpeed"), best({ topSpeedMps: 69.9 }))).toBe(true);
    expect(isRecord(candidate("topSpeed"), best({ topSpeedMps: 70 }))).toBe(false);
  });

  it("decides the tied quarter mile by its time only", () => {
    // A higher speed alone is not a record...
    expect(isRecord(candidate("quarterMile"), best({ quarterMileTime: 11.4, quarterMileSpeedMps: 50 }))).toBe(false);
    // ...and a better time saves its speed too, even if that speed is lower.
    const qm = candidate("quarterMile");
    expect(isRecord(qm, best({ quarterMileTime: 11.6, quarterMileSpeedMps: 65 }))).toBe(true);
    expect(qm.update).toEqual({
      quarterMileTime: 11.5,
      quarterMileSpeedMps: 60.123,
    });
  });

  it("never saves values the host would reject", () => {
    expect(isRecord({ kind: "zeroSixty", mark: 0, value: 130, update: {} }, undefined)).toBe(false);
    expect(isRecord({ kind: "topSpeed", mark: 0, value: 250, update: {} }, undefined)).toBe(false);
    expect(isRecord({ kind: "topSpeed", mark: 0, value: 0, update: {} }, undefined)).toBe(false);
  });
});

describe("dueCandidates", () => {
  it("waits for the save delay and skips handled candidates", () => {
    expect(dueCandidates(run, {}, 11.9).map((c) => c.kind)).toEqual([]);
    expect(dueCandidates(run, {}, 12).map((c) => c.kind)).toEqual(["zeroSixty"]);
    expect(dueCandidates(run, {}, 17).map((c) => c.kind)).toEqual(["zeroSixty", "quarterMile", "topSpeed"]);
    const saves = {
      zeroSixty: { runId: 4, mark: 10, status: "saved" as const },
      topSpeed: { runId: 4, mark: 14, status: "saved" as const }, // an older top speed of this run
      quarterMile: { runId: 3, mark: 12, status: "saved" as const }, // another run
    };
    expect(dueCandidates(run, saves, 17).map((c) => c.kind)).toEqual(["quarterMile", "topSpeed"]);
  });
});
