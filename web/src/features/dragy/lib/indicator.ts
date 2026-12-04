import type { DragyRun } from "@/features/dragy/lib/dragyRun";
import { isRecord, recordCandidates, type RecordKind, type SaveMap } from "@/features/dragy/lib/records";
import type { CarStats } from "@/types/cars";

/**
 * Where a result stands on its card: `pending` = a record whose save countdown is running (starting at `mark`),
 * `none` = nothing to show (not reached yet, or reached but not a record).
 */
export type RecordIndicator =
  { kind: "none" } | { kind: "pending"; mark: number } | { kind: "saving" } | { kind: "saved" } | { kind: "error" };

const NONE: RecordIndicator = { kind: "none" };

/**
 * The save indicator for one result of the current run. `best` is the cached best for the car's rating. While the
 * tracker is still checking whether a result is a record (`checking`), the card keeps what it already showed: a
 * record by the cached best shows "saving", anything else stays plain, so a result that turns out not to be a record
 * never flashes green.
 */
export function indicatorFor(
  kind: RecordKind,
  run: DragyRun | null,
  saves: SaveMap,
  best: CarStats | undefined,
): RecordIndicator {
  if (!run) return NONE;
  const candidate = recordCandidates(run).find((c) => c.kind === kind);
  if (!candidate) return NONE;
  const recordByCache = isRecord(candidate, best);
  const entry = saves[kind];
  if (!entry || entry.runId !== run.id || entry.mark !== candidate.mark) {
    return recordByCache ? { kind: "pending", mark: candidate.mark } : NONE;
  }
  switch (entry.status) {
    case "checking":
      return recordByCache ? { kind: "saving" } : NONE;
    case "saving":
      return { kind: "saving" };
    case "saved":
      return { kind: "saved" };
    case "error":
      // The check failed, so it is unknown whether this was a record: only flag results that looked like one.
      return recordByCache ? { kind: "error" } : NONE;
    case "not-record":
      return NONE;
  }
}
