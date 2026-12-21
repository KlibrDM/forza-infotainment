import { Flag, Loader2, MapPin, Navigation, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatRouteDistance } from "@/lib/format";
import { useNavigationStore, type RouteStatus } from "@/stores/navigationStore";
import { useSettingsStore } from "@/stores/settingsStore";

const STATUS_TEXT: Record<Exclude<RouteStatus, "ready">, string> = {
  idle: "",
  loading: "Finding the route…",
  "no-position": "The route appears once the car is on the map",
  "no-route": "No road route to this spot",
  unavailable: "Road data isn't available for this map",
};

/**
 * Bottom card of the expanded map: a hint before anything is picked, the picked destination with its distance by
 * road and Start navigation, or the navigation in progress with End.
 */
export function NavigationCard({ onStart }: { onStart: () => void }) {
  const selected = useNavigationStore((s) => s.selected);
  const active = useNavigationStore((s) => s.active);
  const route = useNavigationStore((s) => s.route);
  const status = useNavigationStore((s) => s.status);
  const clearSelection = useNavigationStore((s) => s.clearSelection);
  const start = useNavigationStore((s) => s.start);
  const stop = useNavigationStore((s) => s.stop);
  const unit = useSettingsStore((s) => s.speedUnit);
  const destination = selected ?? active;
  const remainingM = status === "ready" && route && route.destinationId === destination?.id ? route.remainingM : null;
  const distance = remainingM === null ? null : formatRouteDistance(remainingM, unit);
  const detail = distance ? `${distance} by road` : STATUS_TEXT[status === "ready" ? "loading" : status];

  if (!destination) {
    return (
      <Card>
        <MapPin className="size-5 shrink-0 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Tap the map to set a destination</p>
      </Card>
    );
  }

  const navigating = !selected;
  return (
    <Card>
      <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
        {navigating ? <Navigation className="size-5" /> : <Flag className="size-5" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{navigating ? `Navigating to ${destination.kind === "pin" ? "your pin" : destination.name}` : destination.name}</p>
        <p className="flex items-center gap-1.5 truncate text-sm text-muted-foreground">
          {status === "loading" && <Loader2 className="size-3.5 animate-spin" />}
          {navigating && distance ? `${distance} to go` : detail}
        </p>
      </div>
      {navigating ? (
        <Button variant="secondary" className="h-11 px-4" onClick={stop}>
          <X /> End
        </Button>
      ) : (
        <>
          <Button
            className="h-11 px-5"
            disabled={status === "no-route" || status === "unavailable"}
            onClick={() => {
              start();
              onStart();
            }}
          >
            <Navigation /> Start Navigation
          </Button>
          <Button variant="ghost" size="icon-lg" className="size-11" aria-label="Clear destination" onClick={clearSelection}>
            <X className="size-5" />
          </Button>
        </>
      )}
    </Card>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="pointer-events-auto flex w-full max-w-xl items-center gap-3 rounded-2xl bg-background p-3 shadow-xl">
      {children}
    </div>
  );
}
