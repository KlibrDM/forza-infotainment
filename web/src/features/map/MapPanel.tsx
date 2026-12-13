import type L from "leaflet";
import { Crosshair, ImageOff } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { MAP_CONFIG } from "@/config/map";
import { CalibrationPanel } from "@/features/map/components/CalibrationPanel";
import { CarCentricFrame } from "@/features/map/components/CarCentricFrame";
import { LiveMap } from "@/features/map/components/LiveMap";
import { MapControls } from "@/features/map/components/MapControls";
import { NoDataOverlay } from "@/features/map/components/NoDataOverlay";
import { SeasonSwitcher } from "@/features/map/components/SeasonSwitcher";
import { useMapProjection } from "@/features/map/hooks/useMapProjection";
import { useMapSeason } from "@/features/map/hooks/useMapSeason";
import { useGameFeed } from "@/features/telemetry/useGameFeed";
import { useSettingsStore } from "@/stores/settingsStore";
import { useUiStore } from "@/stores/uiStore";

/** Right column: live map + controls + calibration tools. */
export function MapPanel() {
  const projection = useMapProjection();
  const mapMode = useUiStore((s) => s.mapMode);
  const setMapMode = useUiStore((s) => s.setMapMode);
  const [map, setMap] = useState<L.Map | null>(null);
  const season = useMapSeason();
  // Remember which image (or tile set) failed, so switching season retries (and clears the notice) on its own.
  const [missingImageUrl, setMissingImageUrl] = useState<string | null>(null);
  const imageMissing = missingImageUrl === season.url;
  const calibrating = mapMode === "calibrate";
  const feed = useGameFeed();
  const viewMode = useSettingsStore((s) => s.mapViewMode);
  // Calibration needs the plain north-up map.
  const carView = viewMode === "car" && !calibrating;
  // Leaflet caches its container size and only re-reads it on window resizes. Watch the Leaflet container itself:
  // it changes size with the panel layout and with the car-centric frame (toggle, and its box tracking the panel
  // height), none of which resize the window. Keep the centre fixed so a followed car stays where it should be.
  useEffect(() => {
    if (!map) return;
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);

  return (
    <div className="relative h-full w-full bg-map-bg">
      <CarCentricFrame active={carView} projection={projection}>
        <LiveMap
          url={season.url}
          projection={projection}
          calibrating={calibrating}
          carView={carView}
          onReady={setMap}
          onImageError={setMissingImageUrl}
        />
      </CarCentricFrame>
      <MapControls map={map} />
      {season.season && <SeasonSwitcher season={season} />}

      {imageMissing && (
        <div className="pointer-events-none absolute inset-0 z-[900] flex items-center justify-center p-6">
          <div className="max-w-md rounded-2xl bg-background p-5 text-center shadow-xl">
            <ImageOff className="mx-auto mb-2 size-8 text-muted-foreground" />
            <p className="font-semibold">{MAP_CONFIG.tiles ? "Map tiles not found" : "Map image not found"}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add <code className="font-mono">{season.url}</code> to <code className="font-mono">web/public</code>
              {MAP_CONFIG.tiles && (
                <>
                  {" "}
                  (cut with <code className="font-mono">tools/make_map_tiles.py</code>)
                </>
              )}
              , or switch to the bundled placeholder in <code className="font-mono">src/config/map.ts</code>.
            </p>
          </div>
        </div>
      )}

      {!projection.result && !calibrating && (
        <div className="absolute inset-x-0 bottom-4 z-[1000] flex justify-center px-4">
          <div className="flex items-center gap-3 rounded-2xl bg-background px-4 py-3 shadow-xl">
            <p className="text-sm">The map isn't calibrated yet, so the car can't be shown.</p>
            <Button size="sm" onClick={() => setMapMode("calibrate")}>
              <Crosshair /> Calibrate
            </Button>
          </div>
        </div>
      )}

      {calibrating && <CalibrationPanel projection={projection} />}

      {/* The map stays mounted underneath (zoom, trail and follow survive). Calibration keeps the map visible so
          existing pins can still be reviewed and edited without the game running. */}
      {feed !== "live" && !calibrating && <NoDataOverlay feed={feed} />}
    </div>
  );
}
