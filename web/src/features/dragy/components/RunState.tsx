import { CircleCheck, Flag, Hand, Pause, Timer, TriangleAlert, Unplug } from "lucide-react";
import { useShallow } from "zustand/react/shallow";

import { timingComplete } from "@/features/dragy/lib/dragyRun";
import { useGameFeed } from "@/features/telemetry/useGameFeed";
import { cn } from "@/lib/utils";
import { useDragyStore } from "@/stores/dragyStore";

/**
 * Short run state (icon + at most two words) for the right of the Dragy header. Hidden in narrow containers (split
 * view on a tablet), where the car name needs the room; shown from 576 px of screen width.
 */
export function RunState() {
  const feed = useGameFeed();
  const { ready, hasRun, timing, complete } = useDragyStore(
    useShallow((s) => {
      const run = s.tracker.run;
      return {
        ready: s.tracker.ready,
        hasRun: run !== null,
        timing: run?.timing ?? false,
        complete: run ? timingComplete(run) : false,
      };
    }),
  );

  const state = (() => {
    if (feed === "paused") return { icon: Pause, text: "Paused", tone: "muted" };
    if (feed !== "live") return { icon: Unplug, text: "No data", tone: "muted" };
    if (!hasRun)
      return ready ? { icon: Flag, text: "Ready", tone: "success" } : { icon: Hand, text: "Stop first", tone: "muted" };
    if (complete) return { icon: CircleCheck, text: "Run complete", tone: "default" };
    if (!timing) return { icon: TriangleAlert, text: "Interrupted", tone: "warning" };
    return { icon: Timer, text: "Timing", tone: "default" };
  })();
  const Icon = state.icon;

  return (
    <p
      role="status"
      className={cn(
        "hidden shrink-0 items-center gap-2 text-sm font-medium whitespace-nowrap @xl:flex",
        state.tone === "muted" && "text-muted-foreground",
        state.tone === "success" && "text-success",
        state.tone === "warning" && "text-warning",
      )}
    >
      <Icon className="size-4" />
      {state.text}
    </p>
  );
}
