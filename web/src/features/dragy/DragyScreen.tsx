import { ListOrdered } from "lucide-react";

import { Progress } from "@/components/ui/progress";
import { RatingRecordsTable } from "@/features/dragy/components/RatingRecordsTable";
import { RecordCard } from "@/features/dragy/components/RecordCard";
import { RunNotice } from "@/features/dragy/components/RunNotice";
import { RunStatus } from "@/features/dragy/components/RunStatus";
import { useDragyCar } from "@/features/dragy/hooks/useDragyCar";
import { QUARTER_MILE_M } from "@/features/dragy/lib/dragyRun";
import { formatSeconds, formatSpeedMps, targetHint, targetLabel } from "@/features/dragy/lib/format";
import { indicatorFor } from "@/features/dragy/lib/indicator";
import { statsForRating } from "@/features/dragy/lib/records";
import { useCarQuery } from "@/hooks/queries";
import { speedLabel } from "@/lib/format";
import { useDragyStore } from "@/stores/dragyStore";
import { useSettingsStore } from "@/stores/settingsStore";

/**
 * Dragy-style performance timer: 0-60 mph, 0-100 mph, quarter mile (time and speed) and top speed for the current
 * run, next to the car's best at its current rating (PI), with every rating's bests below. Timing and saving run in
 * the headless `DragyTracker`, which runs only while this screen is open; this screen shows them. Works full width
 * and in split view (container queries).
 */
export function DragyScreen() {
  const { ordinal, rating } = useDragyCar();
  const unit = useSettingsStore((s) => s.speedUnit);
  const run = useDragyStore((s) => s.tracker.run);
  const saves = useDragyStore((s) => s.saves);
  const { data, isError } = useCarQuery(ordinal);
  const rows = data?.stats ?? [];
  const best = statsForRating(rows, rating);
  const speed = speedLabel(unit);

  const bestLine = (value: number | null | undefined, format: (v: number) => string, label = "Best") => {
    if (ordinal <= 0) return "No car";
    if (isError) return "Records unavailable";
    return value === null || value === undefined ? "No record at this rating yet" : `${label} ${format(value)}`;
  };
  const seconds = (v: number) => `${formatSeconds(v)} s`;
  const speedText = (v: number) => `${formatSpeedMps(v, unit)} ${speed}`;

  /** A timed result: the reached time, or the running time (muted) while it is being timed. */
  const timed = (reached: number | undefined) => {
    if (reached !== undefined) return { value: formatSeconds(reached), live: false };
    if (run?.timing) return { value: formatSeconds(run.elapsed), live: true };
    return { value: "--", live: false };
  };
  const zeroSixty = timed(run?.zeroSixty?.time);
  const zeroHundred = timed(run?.zeroHundred?.time);
  const quarterMile = timed(run?.quarterMile?.time);
  const quarterIndicator = indicatorFor("quarterMile", run, saves, best);

  return (
    <div className="@container space-y-3">
      <RunStatus ordinal={ordinal} rating={rating} />
      <RunNotice />

      <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-3 @5xl:grid-cols-5">
        <RecordCard
          title={targetLabel("zeroSixty", unit)}
          hint={targetHint("zeroSixty", unit)}
          value={zeroSixty.value}
          live={zeroSixty.live}
          unit="s"
          best={bestLine(best?.zeroSixtyTime, seconds)}
          indicator={indicatorFor("zeroSixty", run, saves, best)}
        />
        <RecordCard
          title={targetLabel("zeroHundred", unit)}
          hint={targetHint("zeroHundred", unit)}
          value={zeroHundred.value}
          live={zeroHundred.live}
          unit="s"
          best={bestLine(best?.zeroHundredTime, seconds)}
          indicator={indicatorFor("zeroHundred", run, saves, best)}
        />
        <RecordCard
          title="Quarter mile"
          hint={targetHint("quarterMile", unit)}
          value={quarterMile.value}
          live={quarterMile.live}
          unit="s"
          best={bestLine(best?.quarterMileTime, seconds)}
          indicator={quarterIndicator}
        >
          {run?.timing && !run.quarterMile && (
            <div className="flex w-full items-center gap-2 text-xs text-muted-foreground tabular-nums">
              <Progress value={(run.distanceM / QUARTER_MILE_M) * 100} className="h-1.5" />
              <span className="shrink-0">{Math.floor(run.distanceM)} m</span>
            </div>
          )}
        </RecordCard>
        <RecordCard
          title="Quarter mile speed"
          hint={targetHint("quarterMile", unit)}
          value={formatSpeedMps(run?.quarterMile?.speedMps, unit)}
          unit={speed}
          best={bestLine(best?.quarterMileSpeedMps, speedText)}
          // Saved together with the quarter mile time, only when that time is a record.
          indicator={quarterIndicator}
        />
        <RecordCard
          title="Top speed"
          value={formatSpeedMps(run?.topSpeed?.speedMps, unit)}
          unit={speed}
          best={bestLine(best?.topSpeedMps, speedText)}
          indicator={indicatorFor("topSpeed", run, saves, best)}
        />
      </div>

      <section className="space-y-3 rounded-2xl bg-muted/40 p-4" aria-label="Ranking">
        <h3 className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          <ListOrdered className="size-4" />
          Ranking
        </h3>
        {ordinal <= 0 ? (
          <p className="text-sm text-muted-foreground">Drive a car to see its records.</p>
        ) : isError ? (
          <p className="text-sm text-muted-foreground">
            Records are unavailable: the host app's car database could not be reached.
          </p>
        ) : (
          <RatingRecordsTable rows={rows} rating={rating} unit={unit} />
        )}
      </section>
    </div>
  );
}
