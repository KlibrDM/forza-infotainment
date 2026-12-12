import L from "leaflet";
import { ImageOverlay, MapContainer } from "react-leaflet";

import { MAP_CONFIG } from "@/config/map";
import { CalibrationLayer } from "@/features/map/components/CalibrationLayer";
import { CarMarker } from "@/features/map/components/CarMarker";
import { FollowController } from "@/features/map/components/FollowController";
import { TrailLayer } from "@/features/map/components/TrailLayer";
import { ViewZoomController } from "@/features/map/components/ViewZoomController";
import type { MapProjection } from "@/features/map/hooks/useMapProjection";
import { IMAGE_BOUNDS, IMAGE_CENTER } from "@/features/map/lib/coords";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/stores/settingsStore";

type Props = {
  /** Map image to show (the current season's, see `useMapSeason`). */
  imageUrl: string;
  projection: MapProjection;
  calibrating: boolean;
  carView: boolean;
  onReady: (map: L.Map) => void;
  onImageError: () => void;
};

/**
 * Pixel-space map (CRS.Simple) showing a single large image.
 * For very large maps (> ~16k px) switch ImageOverlay to a TileLayer of pre-cut tiles.
 */
export function LiveMap({
  imageUrl,
  projection,
  calibrating,
  carView,
  onReady,
  onImageError,
}: Props) {
  const showTrail = useSettingsStore((s) => s.mapShowTrail);
  const zoom = MAP_CONFIG.zoom[carView ? "car" : "north"];

  return (
    <MapContainer
      ref={(map) => {
        if (map) onReady(map);
      }}
      crs={L.CRS.Simple}
      center={IMAGE_CENTER}
      zoom={zoom.initial}
      maxBounds={IMAGE_BOUNDS.pad(0.25)}
      minZoom={zoom.min}
      maxZoom={zoom.max}
      zoomSnap={0.25}
      zoomDelta={0.5}
      wheelPxPerZoomLevel={90}
      zoomControl={false}
      attributionControl={false}
      className={cn("h-full w-full", calibrating && "cursor-crosshair")}
    >
      <ImageOverlay
        url={imageUrl}
        bounds={IMAGE_BOUNDS}
        eventHandlers={{ error: onImageError }}
      />
      {showTrail && <TrailLayer projection={projection} />}
      {calibrating && <CalibrationLayer projection={projection} />}
      <CarMarker projection={projection} />
      <FollowController projection={projection} enabled={!calibrating} locked={carView} />
      <ViewZoomController zoom={zoom} />
    </MapContainer>
  );
}
