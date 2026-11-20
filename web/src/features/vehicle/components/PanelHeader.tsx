import { Maximize, Minimize } from "lucide-react";

import { Button } from "@/components/ui/button";
import { LINK_LABEL, useTelemetryLink, type TelemetryLink } from "@/features/telemetry/useTelemetryLink";
import { useClock } from "@/hooks/useClock";
import { useFullscreen } from "@/hooks/useFullscreen";
import { cn } from "@/lib/utils";

const LINK_DOT: Record<TelemetryLink, string> = {
  live: "bg-success",
  waiting: "bg-warning animate-pulse",
  "no-listener": "bg-warning",
  offline: "bg-destructive animate-pulse",
};

/** Top status row: clock, data-link status, fullscreen toggle. */
export function PanelHeader() {
  const now = useClock();
  const link = useTelemetryLink();
  const { isFullscreen, supported, toggle } = useFullscreen();

  return (
    <header className="flex items-center justify-between gap-2">
      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-semibold tabular-nums">{now.format("HH:mm")}</span>
        <span className="text-sm text-muted-foreground">{now.format("ddd D MMM")}</span>
      </div>
      <div className="flex items-center gap-1">
        <span className="flex items-center gap-2 rounded-full bg-muted/60 px-3 py-1 text-xs font-medium">
          <span className={cn("size-2 rounded-full", LINK_DOT[link])} />
          {LINK_LABEL[link]}
        </span>
        {supported && (
          <Button variant="ghost" size="icon" onClick={toggle} aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}>
            {isFullscreen ? <Minimize /> : <Maximize />}
          </Button>
        )}
      </div>
    </header>
  );
}
