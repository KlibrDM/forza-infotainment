/**
 * Which results of a Dragy run are records, and what to save for them (pure, no React).
 *
 * Records are kept per car ordinal and rating (PI). A time is better when it is lower, a speed when it is higher.
 * The quarter mile time and its speed are tied: both are saved when the time is better, never the speed alone.
 */
import { SAVE_AFTER_S, type DragyRun } from "@/features/dragy/lib/dragyRun";
import type { CarStats, CarStatsUpdate } from "@/types/cars";

export const RECORD_KINDS = ["zeroSixty", "zeroHundred", "quarterMile", "topSpeed"] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

/** A result of the current run that can be saved. `mark` is the local clock time its save countdown started. */
export type RecordCandidate = {
  kind: RecordKind;
  mark: number;
  /** Seconds for times, m/s for the top speed. */
  value: number;
  /** What a save sends (rounded like the host stores it). */
  update: CarStatsUpdate;
};

/**
 * `checking`: the save countdown is over and the tracker is fetching the latest best to decide; `saving`: it is a
 * record and the save request is out.
 */
export type SaveStatus = "checking" | "saving" | "saved" | "not-record" | "error";
/** What happened to the candidate with this `runId` and `mark`. */
export type SaveEntry = { runId: number; mark: number; status: SaveStatus };
export type SaveMap = Partial<Record<RecordKind, SaveEntry>>;

/** The host stores 3 decimals; compare and send the same precision so a saved value equals the cached one. */
export const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** Accepted ranges, as in forza_infotainment/storage/stats.py. Anything outside is never saved. */
const TIME_LIMITS: Record<Exclude<RecordKind, "topSpeed">, number> = {
  zeroSixty: 120,
  zeroHundred: 240,
  quarterMile: 600,
};
const MAX_SPEED_MPS = 200;
const MIN_TIME_S = 0.01;

/** Results of a run that are reached (times) or set (top speed), whatever the records are. */
export function recordCandidates(run: DragyRun): RecordCandidate[] {
  const out: RecordCandidate[] = [];
  if (run.zeroSixty) {
    const time = round3(run.zeroSixty.time);
    out.push({
      kind: "zeroSixty",
      mark: run.zeroSixty.reachedAt,
      value: time,
      update: { zeroSixtyTime: time },
    });
  }
  if (run.zeroHundred) {
    const time = round3(run.zeroHundred.time);
    out.push({
      kind: "zeroHundred",
      mark: run.zeroHundred.reachedAt,
      value: time,
      update: { zeroHundredTime: time },
    });
  }
  if (run.quarterMile) {
    const time = round3(run.quarterMile.time);
    out.push({
      kind: "quarterMile",
      mark: run.quarterMile.reachedAt,
      value: time,
      update: {
        quarterMileTime: time,
        quarterMileSpeedMps: round3(run.quarterMile.speedMps),
      },
    });
  }
  if (run.topSpeed) {
    const speed = round3(run.topSpeed.speedMps);
    out.push({
      kind: "topSpeed",
      mark: run.topSpeed.changedAt,
      value: speed,
      update: { topSpeedMps: speed },
    });
  }
  return out;
}

/** The stored best for a kind, or null when nothing is saved yet. */
export function bestValue(kind: RecordKind, best: CarStats | undefined): number | null {
  if (!best) return null;
  switch (kind) {
    case "zeroSixty":
      return best.zeroSixtyTime;
    case "zeroHundred":
      return best.zeroHundredTime;
    case "quarterMile":
      return best.quarterMileTime;
    case "topSpeed":
      return best.topSpeedMps;
  }
}

/** Whether a candidate beats the stored best for its car and rating (and is a value the host accepts). */
export function isRecord(candidate: RecordCandidate, best: CarStats | undefined): boolean {
  const current = bestValue(candidate.kind, best);
  if (candidate.kind === "topSpeed") {
    const speed = candidate.value;
    return speed > 0 && speed <= MAX_SPEED_MPS && (current === null || speed > current);
  }
  const time = candidate.value;
  if (time < MIN_TIME_S || time > TIME_LIMITS[candidate.kind]) return false;
  if (candidate.kind === "quarterMile") {
    const speed = candidate.update.quarterMileSpeedMps ?? -1;
    if (speed < 0 || speed > MAX_SPEED_MPS) return false;
  }
  return current === null || time < current;
}

/** Whether the save of this candidate was already handled (started, done, or found not to be a record). */
export const isHandled = (candidate: RecordCandidate, runId: number, saves: SaveMap) => {
  const entry = saves[candidate.kind];
  return entry !== undefined && entry.runId === runId && entry.mark === candidate.mark;
};

/** Candidates whose save countdown is over and that were not handled yet. */
export function dueCandidates(run: DragyRun, saves: SaveMap, clock: number): RecordCandidate[] {
  return recordCandidates(run).filter((c) => clock - c.mark >= SAVE_AFTER_S && !isHandled(c, run.id, saves));
}

/** Records of `stats` for `rating`, if any were saved. */
export const statsForRating = (stats: CarStats[] | undefined, rating: number) =>
  stats?.find((row) => row.rating === rating);
