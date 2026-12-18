import { SatelliteDish } from "lucide-react";

import { MapView } from "@/features/map/components/MapView";
import { useMapProjection } from "@/features/map/hooks/useMapProjection";
import { useMapSeason } from "@/features/map/hooks/useMapSeason";
import { useGameFeed } from "@/features/telemetry/useGameFeed";
import { cn } from "@/lib/utils";

/**
 * The live map for a cluster, filling its box: the dashboard's map with the user's map settings (view mode, trail,
 * season), always following the car and not draggable. Dims with a small notice while the game sends no data.
 * Isolated, so Leaflet's panes (z-index up to 1000) stay below whatever the cluster draws over the map.
 */
export function ClusterMap({ className }: { className?: string }) {
  const projection = useMapProjection();
  const season = useMapSeason();
  const feed = useGameFeed();

  return (
    <div className={cn("relative isolate overflow-hidden bg-map-bg [container-type:size]", className)}>
      <MapView projection={projection} url={season.url} displayOnly />
      {feed !== "live" && (
        <div
          role="status"
          className="absolute inset-0 z-[1050] flex flex-col items-center justify-center gap-[3cqmin] bg-black/75 text-white/70"
        >
          <SatelliteDish className="size-[14cqmin]" strokeWidth={1.5} aria-hidden />
          <span className="text-[max(11px,5cqmin)] font-medium">No data from the game</span>
        </div>
      )}
    </div>
  );
}
