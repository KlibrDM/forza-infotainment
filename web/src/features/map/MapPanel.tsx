import type L from "leaflet";
import { Crosshair, ImageOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { MAP_CONFIG } from "@/config/map";
import { CalibrationPanel } from "@/features/map/components/CalibrationPanel";
import { CarCentricFrame } from "@/features/map/components/CarCentricFrame";
import { LiveMap } from "@/features/map/components/LiveMap";
import { MapControls } from "@/features/map/components/MapControls";
import { useMapProjection } from "@/features/map/hooks/useMapProjection";
import { useSettingsStore } from "@/stores/settingsStore";
import { useUiStore } from "@/stores/uiStore";

/** Right column: live map + controls + calibration tools. */
export function MapPanel() {
  const projection = useMapProjection();
  const mapMode = useUiStore((s) => s.mapMode);
  const setMapMode = useUiStore((s) => s.setMapMode);
  const [map, setMap] = useState<L.Map | null>(null);
  const [imageMissing, setImageMissing] = useState(false);
  const calibrating = mapMode === "calibrate";
  const viewMode = useSettingsStore((s) => s.mapViewMode);
  // Calibration needs the plain north-up map.
  const carView = viewMode === "car" && !calibrating;
  const containerRef = useRef<HTMLDivElement>(null);

  // Leaflet only listens to window resizes; keep it in sync with layout changes too.
  useEffect(() => {
    if (!map || !containerRef.current) return;
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [map]);

  // The map container changes size when the car-centric frame turns on/off.
  useEffect(() => {
    map?.invalidateSize({ pan: false });
  }, [map, carView]);

  return (
    <div ref={containerRef} className="relative h-full w-full bg-map-bg">
      <CarCentricFrame active={carView} projection={projection}>
        <LiveMap
          projection={projection}
          calibrating={calibrating}
          carView={carView}
          onReady={setMap}
          onImageError={() => setImageMissing(true)}
        />
      </CarCentricFrame>
      <MapControls map={map} />

      {imageMissing && (
        <div className="pointer-events-none absolute inset-0 z-[900] flex items-center justify-center p-6">
          <div className="max-w-md rounded-2xl bg-background/90 p-5 text-center shadow-xl backdrop-blur">
            <ImageOff className="mx-auto mb-2 size-8 text-muted-foreground" />
            <p className="font-semibold">Map image not found</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add <code className="font-mono">{MAP_CONFIG.imageUrl}</code> to <code className="font-mono">web/public</code>, or
              switch to the bundled placeholder in <code className="font-mono">src/config/map.ts</code>.
            </p>
          </div>
        </div>
      )}

      {!projection.result && !calibrating && (
        <div className="absolute inset-x-0 bottom-4 z-[1000] flex justify-center px-4">
          <div className="flex items-center gap-3 rounded-2xl bg-background/90 px-4 py-3 shadow-xl backdrop-blur">
            <p className="text-sm">The map isn't calibrated yet, so the car can't be shown.</p>
            <Button size="sm" onClick={() => setMapMode("calibrate")}>
              <Crosshair /> Calibrate
            </Button>
          </div>
        </div>
      )}

      {calibrating && <CalibrationPanel projection={projection} />}
    </div>
  );
}
