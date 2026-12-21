import L from "leaflet";
import type { ReactNode } from "react";
import { ImageOverlay, MapContainer } from "react-leaflet";

import { MAP_CONFIG, type ViewZoom } from "@/config/map";
import { CalibrationLayer } from "@/features/map/components/CalibrationLayer";
import { CarMarker } from "@/features/map/components/CarMarker";
import { FollowController } from "@/features/map/components/FollowController";
import { TileMapLayer } from "@/features/map/components/TileMapLayer";
import { TrailLayer } from "@/features/map/components/TrailLayer";
import { ViewZoomController } from "@/features/map/components/ViewZoomController";
import { RouteLayer } from "@/features/navigation/components/RouteLayer";
import type { MapProjection } from "@/features/map/hooks/useMapProjection";
import { IMAGE_BOUNDS, IMAGE_CENTER } from "@/features/map/lib/coords";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/stores/settingsStore";

type Props = {
  /** Map image or tile URL template to show (the current season's, see `useMapSeason`). */
  url: string;
  projection: MapProjection;
  calibrating: boolean;
  carView: boolean;
  /** Always follows the car and ignores pan and zoom gestures (see `MapView`). */
  displayOnly?: boolean;
  onReady: (map: L.Map) => void;
  /** Called with the url when the image (or every tile in view) failed to load. */
  onImageError: (url: string) => void;
  /**
   * The expanded map: its own zoom limits, never follows the car (it is for looking around and picking a GPS
   * destination, and must not change the dashboard map's follow setting), and shows the route being previewed.
   */
  expanded?: { zoom: ViewZoom };
  /** Extra layers, mounted after the built-in ones. */
  children?: ReactNode;
};

/**
 * Pixel-space map (CRS.Simple) showing the map image: as tiles when `MAP_CONFIG.tiles` is set (only the tiles in view
 * are loaded and drawn), otherwise as a single image.
 */
export function LiveMap({
  url,
  projection,
  calibrating,
  carView,
  displayOnly = false,
  onReady,
  onImageError,
  expanded,
  children,
}: Props) {
  const showTrail = useSettingsStore((s) => s.mapShowTrail);
  const gpsNavigation = useSettingsStore((s) => s.gpsNavigation);
  const zoom = expanded?.zoom ?? MAP_CONFIG.zoom[carView ? "car" : "north"];
  const tiles = MAP_CONFIG.tiles;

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
      // Tiles appear at once, as the single image did, without per-frame fade work.
      fadeAnimation={false}
      className={cn("h-full w-full", calibrating && "cursor-crosshair")}
    >
      {tiles ? (
        // The car view's map box is already much larger than what shows on screen, so it needs no extra tiles.
        <TileMapLayer url={url} tiles={tiles} preloadTiles={carView ? 0 : 1} onMissing={onImageError} />
      ) : (
        <ImageOverlay url={url} bounds={IMAGE_BOUNDS} eventHandlers={{ error: () => onImageError(url) }} />
      )}
      {showTrail && <TrailLayer projection={projection} />}
      {calibrating && <CalibrationLayer projection={projection} />}
      {gpsNavigation && !calibrating && <RouteLayer projection={projection} preview={expanded !== undefined} />}
      <CarMarker projection={projection} />
      {!expanded && (
        <FollowController projection={projection} enabled={!calibrating} locked={carView || displayOnly} />
      )}
      <ViewZoomController zoom={zoom} />
      {children}
    </MapContainer>
  );
}
