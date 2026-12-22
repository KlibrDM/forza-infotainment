import L from "leaflet";
import { LocateFixed, Minus, Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useMap } from "react-leaflet";

import { MAP_CONFIG } from "@/config/map";
import { LiveMap } from "@/features/map/components/LiveMap";
import { BESIDE_PANEL, ControlButton, MarkerMenuButton } from "@/features/map/components/MapControls";
import { useMapProjection, type MapProjection } from "@/features/map/hooks/useMapProjection";
import { useMapSeason } from "@/features/map/hooks/useMapSeason";
import { imageToLatLng } from "@/features/map/lib/coords";
import { MarkerPanel } from "@/features/markers/components/MarkerPanel";
import { DestinationPicker } from "@/features/navigation/components/DestinationPicker";
import { NavigationCard } from "@/features/navigation/components/NavigationCard";
import { selectRouteTarget, useNavigationStore } from "@/stores/navigationStore";
import { cn } from "@/lib/utils";
import { useTelemetryStore } from "@/stores/telemetryStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { useUiStore } from "@/stores/uiStore";

const EXPANDED = { zoom: MAP_CONFIG.expandedZoom };

const carLatLng = (projection: MapProjection) => {
  const packet = useTelemetryStore.getState().packet;
  if (packet?.positionX === undefined || packet.positionZ === undefined) return null;
  const image = projection.project({ x: packet.positionX, z: packet.positionZ });
  return image ? imageToLatLng(image) : null;
};

/**
 * Where the expanded map opens: showing the whole route (and the car) when there is one, else centred on the car.
 * Mounted after `ViewZoomController`, so it runs after that has applied the zoom limits.
 */
function InitialView({ projection }: { projection: MapProjection }) {
  const map = useMap();

  useEffect(() => {
    const state = useNavigationStore.getState();
    const target = selectRouteTarget(state);
    const car = carLatLng(projection);
    if (target && state.route?.destinationId === target.id && state.route.points.length >= 2) {
      const bounds = L.latLngBounds(state.route.points.map(imageToLatLng)).extend(imageToLatLng(target.image));
      if (car) bounds.extend(car);
      map.fitBounds(bounds, { padding: [64, 64], paddingBottomRight: [64, 120], maxZoom: 1, animate: false });
    } else if (car) {
      map.setView(car, MAP_CONFIG.expandedZoom.initial, { animate: false });
    }
    // Only when the map opens (the projection only changes with the calibration): afterwards the player pans and
    // zooms freely.
  }, [map, projection]);

  return null;
}

/**
 * The map expanded over the details panel and any screen (split or not), with the gear rail and dock still visible.
 * Part of the experimental GPS navigation (`settingsStore.gpsNavigation`): nothing shows while that is off.
 * Always north-up, pans and zooms freely, and is where GPS destinations are picked: tap the map (or a landmark),
 * then Start Navigation. Closing it drops a destination that wasn't started.
 */
export function ExpandedMap() {
  const expanded = useUiStore((s) => s.mapExpanded);
  const enabled = useSettingsStore((s) => s.gpsNavigation);
  return expanded && enabled ? <ExpandedMapView /> : null;
}

function ExpandedMapView() {
  const setMapExpanded = useUiStore((s) => s.setMapExpanded);
  const projection = useMapProjection();
  const season = useMapSeason();
  const [map, setMap] = useState<L.Map | null>(null);
  const mapMarkers = useSettingsStore((s) => s.mapMarkers);
  const markerMenu = useUiStore((s) => s.markerMenuOpen);
  const markerMenuOpen = markerMenu && mapMarkers;
  const close = () => setMapExpanded(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMapExpanded(false);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      // However the map closes (close button, Escape, a dock screen, calibration), an unstarted pick is dropped.
      useNavigationStore.getState().clearSelection();
    };
  }, [setMapExpanded]);

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Map"
      className="absolute top-2 right-2 bottom-0 left-2 z-[1200] overflow-hidden rounded-2xl bg-map-bg shadow-lg animate-in duration-200 fade-in-0 zoom-in-95"
    >
      <LiveMap
        url={season.url}
        projection={projection}
        calibrating={false}
        carView={false}
        onReady={setMap}
        onImageError={noop}
        expanded={EXPANDED}
      >
        <DestinationPicker />
        <InitialView projection={projection} />
      </LiveMap>

      <div className={cn("absolute top-3 z-[1000] flex flex-col gap-2 transition-[right]", markerMenuOpen ? BESIDE_PANEL : "right-3")}>
        <ControlButton label="Close map" onClick={close}>
          <X />
        </ControlButton>
        <ControlButton label="Zoom in" onClick={() => map?.zoomIn()}>
          <Plus />
        </ControlButton>
        <ControlButton label="Zoom out" onClick={() => map?.zoomOut()}>
          <Minus />
        </ControlButton>
        <ControlButton
          label="Show the car"
          onClick={() => {
            const car = carLatLng(projection);
            if (car) map?.panTo(car);
          }}
        >
          <LocateFixed />
        </ControlButton>
        <MarkerMenuButton />
      </div>
      {markerMenuOpen && <MarkerPanel />}

      <div className="pointer-events-none absolute inset-x-0 bottom-3 z-[1000] flex justify-center px-3">
        <NavigationCard onStart={close} />
      </div>
    </div>
  );
}

const noop = () => {};
