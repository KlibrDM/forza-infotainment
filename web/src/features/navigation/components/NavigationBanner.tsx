import { Navigation, X } from "lucide-react";

import { formatRouteDistance } from "@/lib/format";
import { useNavigationStore } from "@/stores/navigationStore";
import { useSettingsStore } from "@/stores/settingsStore";

/** Dashboard map (bottom-left) while navigating: distance left by road, and a button to end the navigation. */
export function NavigationBanner() {
  const active = useNavigationStore((s) => s.active);
  const remainingM = useNavigationStore((s) =>
    s.active && s.status === "ready" && s.route?.destinationId === s.active.id ? s.route.remainingM : null,
  );
  const stop = useNavigationStore((s) => s.stop);
  const unit = useSettingsStore((s) => s.speedUnit);

  if (!active) return null;
  return (
    <div className="absolute bottom-3 left-3 z-[1000] flex items-center gap-1 rounded-xl bg-background py-0.5 pr-0.5 pl-3 shadow-lg">
      <Navigation className="size-4 text-primary" />
      <span className="px-1.5 text-sm font-semibold tabular-nums">
        {remainingM === null ? "Routing…" : formatRouteDistance(remainingM, unit)}
      </span>
      <button
        type="button"
        aria-label="End navigation"
        onClick={stop}
        className="flex size-11 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted active:scale-95"
      >
        <X className="size-5" />
      </button>
    </div>
  );
}
