import type L from "leaflet";
import { useCallback, useEffect, useState } from "react";

import { CarCentricFrame } from "@/features/map/components/CarCentricFrame";
import { LiveMap } from "@/features/map/components/LiveMap";
import type { MapProjection } from "@/features/map/hooks/useMapProjection";
import { useSettingsStore } from "@/stores/settingsStore";

type Props = {
  projection: MapProjection;
  /** Map image or tile URL template (the current season's, see `useMapSeason`). */
  url: string;
  calibrating?: boolean;
  /**
   * For maps that only show the car (instrument clusters): always follows the car, and can't be panned or zoomed by
   * touch. The view mode, trail and season still come from the user's map settings.
   */
  displayOnly?: boolean;
  onReady?: (map: L.Map) => void;
  onImageError?: (url: string) => void;
};

/**
 * The live map with the user's view settings (north-up or car view), filling its parent. Used by the dashboard's map
 * panel and by instrument clusters.
 */
export function MapView({ projection, url, calibrating = false, displayOnly = false, onReady, onImageError }: Props) {
  const [map, setMap] = useState<L.Map | null>(null);
  const viewMode = useSettingsStore((s) => s.mapViewMode);
  // Calibration needs the plain north-up map.
  const carView = viewMode === "car" && !calibrating;

  const handleReady = useCallback(
    (instance: L.Map) => {
      setMap(instance);
      onReady?.(instance);
    },
    [onReady],
  );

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
    <CarCentricFrame active={carView} projection={projection}>
      <LiveMap
        url={url}
        projection={projection}
        calibrating={calibrating}
        carView={carView}
        displayOnly={displayOnly}
        onReady={handleReady}
        onImageError={onImageError ?? noop}
      />
    </CarCentricFrame>
  );
}

const noop = () => {};
