import type L from "leaflet";
import { Crosshair, ImageOff } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { MAP_CONFIG } from "@/config/map";
import { CalibrationPanel } from "@/features/map/components/CalibrationPanel";
import { MapControls } from "@/features/map/components/MapControls";
import { MapView } from "@/features/map/components/MapView";
import { NoDataOverlay } from "@/features/map/components/NoDataOverlay";
import { SeasonSwitcher } from "@/features/map/components/SeasonSwitcher";
import { MarkerPanel } from "@/features/markers/components/MarkerPanel";
import { useMapProjection } from "@/features/map/hooks/useMapProjection";
import { useMapSeason } from "@/features/map/hooks/useMapSeason";
import { NavigationBanner } from "@/features/navigation/components/NavigationBanner";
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
  const gpsNavigation = useSettingsStore((s) => s.gpsNavigation);
  const mapMarkers = useSettingsStore((s) => s.mapMarkers);
  const markerMenuOpen = useUiStore((s) => s.markerMenuOpen);
  const covered = feed !== "live" && !calibrating;

  return (
    <div className="relative h-full w-full bg-map-bg">
      <MapView
        projection={projection}
        url={season.url}
        calibrating={calibrating}
        onReady={setMap}
        onImageError={setMissingImageUrl}
      />
      <MapControls map={map} covered={covered} />
      {season.season && <SeasonSwitcher season={season} />}
      {gpsNavigation && !calibrating && projection.result && <NavigationBanner />}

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
      {mapMarkers && markerMenuOpen && !calibrating && !covered && <MarkerPanel />}

      {/* The map stays mounted underneath (zoom, trail and follow survive). Calibration keeps the map visible so
          existing pins can still be reviewed and edited without the game running. */}
      {covered && <NoDataOverlay feed={feed} />}
    </div>
  );
}
