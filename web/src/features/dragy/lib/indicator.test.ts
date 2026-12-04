import { describe, expect, it } from "vitest";

import type { DragyRun } from "@/features/dragy/lib/dragyRun";
import { indicatorFor } from "@/features/dragy/lib/indicator";
import type { SaveMap, SaveStatus } from "@/features/dragy/lib/records";
import type { CarStats } from "@/types/cars";

const run: DragyRun = {
  id: 2,
  ordinal: 3001,
  rating: 850,
  startT: 0,
  elapsed: 3,
  distanceM: 50,
  timing: true,
  zeroSixty: { time: 2.9, reachedAt: 10 },
  zeroHundred: null,
  quarterMile: null,
  topSpeed: null,
  stillSince: null,
};

const best = (zeroSixtyTime: number): CarStats => ({
  rating: 850,
  topSpeedMps: null,
  zeroSixtyTime,
  zeroHundredTime: null,
  quarterMileTime: null,
  quarterMileSpeedMps: null,
  createdAt: "2026-12-01T10:00:00+00:00",
  updatedAt: "2026-12-01T10:00:00+00:00",
});

const saves = (status: SaveStatus): SaveMap => ({ zeroSixty: { runId: 2, mark: 10, status } });
const kinds = (cached: CarStats, states: (SaveStatus | null)[]) =>
  states.map((s) => indicatorFor("zeroSixty", run, s ? saves(s) : {}, cached).kind);

describe("indicatorFor", () => {
  it("never highlights a result that is not a record while its save is checked", () => {
    // 2.9 s against a 2.6 s best: countdown over -> checking -> not a record.
    expect(kinds(best(2.6), [null, "checking", "not-record"])).toEqual(["none", "none", "none"]);
  });

  it("shows a record's countdown, then saving, then saved, without dropping back in between", () => {
    // 2.9 s against a 3.1 s best. After the save the cache holds 2.9 itself, so it no longer counts as a record.
    expect(kinds(best(3.1), [null, "checking", "saving"])).toEqual(["pending", "saving", "saving"]);
    expect(kinds(best(2.9), ["saving", "saved"])).toEqual(["saving", "saved"]);
  });

  it("flags a failed check only for results that looked like records", () => {
    expect(kinds(best(3.1), ["error"])).toEqual(["error"]);
    expect(kinds(best(2.6), ["error"])).toEqual(["none"]);
  });

  it("ignores entries of another run or an older mark", () => {
    expect(indicatorFor("zeroSixty", run, { zeroSixty: { runId: 1, mark: 10, status: "saved" } }, best(3.1)).kind).toBe(
      "pending",
    );
    expect(indicatorFor("zeroSixty", run, { zeroSixty: { runId: 2, mark: 9, status: "saved" } }, best(2.6)).kind).toBe(
      "none",
    );
  });
});
