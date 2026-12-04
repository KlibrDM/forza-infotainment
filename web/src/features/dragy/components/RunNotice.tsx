import { Info } from "lucide-react";

import { CountdownBar } from "@/features/dragy/components/CountdownBar";
import { RESET_AFTER_S } from "@/features/dragy/lib/dragyRun";
import { cn } from "@/lib/utils";
import { useDragyStore } from "@/stores/dragyStore";

/**
 * The line under the status: normally the "only tracked while open" notice; while the car stands still in a run,
 * the reset countdown instead. Both are always rendered in the same grid cell (the hidden one invisible), so the line
 * is as tall as the taller of the two at any width and swapping them never shifts the layout.
 */
export function RunNotice() {
  const stillSince = useDragyStore((s) => s.tracker.run?.stillSince ?? null);
  const stopped = stillSince !== null;

  return (
    <div className="grid px-1 text-xs">
      <p
        className={cn("flex items-start gap-2 text-muted-foreground [grid-area:1/1]", stopped && "invisible")}
        aria-hidden={stopped || undefined}
      >
        <Info className="mt-px size-3.5 shrink-0" />
        Runs are only timed and saved while this screen is open. Closing it discards the current run.
      </p>
      <div className={cn("space-y-1.5 self-start [grid-area:1/1]", !stopped && "invisible")} aria-hidden={!stopped}>
        <p className="text-warning">Stopped - the run resets in {RESET_AFTER_S} seconds unless you drive off</p>
        {stopped ? (
          <CountdownBar start={stillSince} duration={RESET_AFTER_S} barClassName="bg-warning" />
        ) : (
          <div className="h-1.5" />
        )}
      </div>
    </div>
  );
}
