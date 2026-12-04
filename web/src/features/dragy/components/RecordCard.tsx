import { CircleAlert, Loader2, Trophy } from "lucide-react";
import type { ReactNode } from "react";

import { CountdownBar } from "@/features/dragy/components/CountdownBar";
import { SAVE_AFTER_S, SAVE_INDICATOR_DELAY_S } from "@/features/dragy/lib/dragyRun";
import type { RecordIndicator } from "@/features/dragy/lib/indicator";
import { cn } from "@/lib/utils";

/**
 * One Dragy result: this run's value, the best at the car's current rating, and the save indicator. Every slot has a
 * fixed height (the detail line is reserved even when empty), so values, the countdown and the highlight never change
 * the card's size.
 */
export function RecordCard({
  title,
  hint,
  value,
  unit,
  live = false,
  best,
  indicator,
  children,
}: {
  title: string;
  /** Faded extra after the title (e.g. "0–60 mph" next to "0–97 km/h"). */
  hint?: string;
  /** This run's value, or "--". */
  value: string;
  unit: string;
  /** Value still running (shown muted). */
  live?: boolean;
  /** "Best 3.21 s" line. */
  best: string;
  indicator: RecordIndicator;
  /** One line of extra content under the value (e.g. distance progress); its space is kept when empty. */
  children?: ReactNode;
}) {
  const highlight = indicator.kind === "pending" || indicator.kind === "saving" || indicator.kind === "saved";
  return (
    <section
      aria-label={title}
      className={cn(
        "flex min-w-0 flex-col gap-1 rounded-2xl bg-muted/40 p-4 ring-1 ring-transparent transition-colors",
        highlight && "bg-success/10 ring-success/40",
      )}
    >
      <h3 className="truncate text-xs font-semibold tracking-wider text-muted-foreground uppercase">
        {title}
        {hint && <span className="ml-1.5 font-medium opacity-60">· {hint}</span>}
      </h3>
      <p className={cn("truncate text-3xl font-semibold tabular-nums", live && "text-muted-foreground")}>
        {value}
        <span className="ml-1 text-sm font-normal text-muted-foreground">{unit}</span>
      </p>
      <div className="flex h-4 items-center">{children}</div>
      <p className="truncate text-xs text-muted-foreground tabular-nums">{best}</p>
      {/* Fits the tallest indicator (label + countdown bar). */}
      <div className="mt-auto h-7 pt-1">
        <Indicator indicator={indicator} />
      </div>
    </section>
  );
}

function Indicator({ indicator }: { indicator: RecordIndicator }) {
  switch (indicator.kind) {
    case "none":
      return null;
    case "pending":
      return (
        <CountdownBar
          start={indicator.mark}
          duration={SAVE_AFTER_S}
          delay={SAVE_INDICATOR_DELAY_S}
          barClassName="bg-success"
          label={
            <p className="flex items-center gap-1 text-xs font-medium text-success">
              <Trophy className="size-3.5" /> New record · saving
            </p>
          }
        />
      );
    case "saving":
      return (
        <p className="flex items-center gap-1 text-xs font-medium text-success">
          <Loader2 className="size-3.5 animate-spin" /> Saving…
        </p>
      );
    case "saved":
      return (
        <p className="flex items-center gap-1 text-xs font-medium text-success">
          <Trophy className="size-3.5" /> New record saved
        </p>
      );
    case "error":
      return (
        <p className="flex items-center gap-1 text-xs font-medium text-destructive">
          <CircleAlert className="size-3.5" /> Not saved
        </p>
      );
  }
}
