import L from "leaflet";
import { useMemo } from "react";
import { Marker, Polyline } from "react-leaflet";
import { useShallow } from "zustand/react/shallow";

import type { MapProjection } from "@/features/map/hooks/useMapProjection";
import { CarViewOverlay } from "@/features/map/components/CarViewOverlay";
import { useCarView } from "@/features/map/lib/carViewContext";
import { imageToLatLng } from "@/features/map/lib/coords";
import type { ImagePoint } from "@/lib/map/calibration";
import { useNavigationStore } from "@/stores/navigationStore";
import { useTelemetryStore } from "@/stores/telemetryStore";

const ROUTE_CASING = { color: "#06283d", weight: 11, opacity: 0.55, lineCap: "round", lineJoin: "round" } as const;
const ROUTE_CORE = { color: "#3cc8ff", weight: 6, opacity: 1, lineCap: "round", lineJoin: "round" } as const;
/** From a car or destination off the road to the road the route uses. */
const CONNECTOR = { color: "#3cc8ff", weight: 3, opacity: 0.9, dashArray: "2 8", lineCap: "round" } as const;

const PIN_W = 34;
const PIN_H = 44;
/** Static markup (no data in it), shared by the Leaflet icon and the car view's overlay. */
const PIN_SVG = `
  <svg viewBox="0 0 34 44" width="${PIN_W}" height="${PIN_H}" style="display:block;filter: drop-shadow(0 2px 3px rgba(0,0,0,.45))">
    <path d="M17 42 C17 42 3 26 3 16 A14 14 0 0 1 31 16 C31 26 17 42 17 42 Z" fill="#e5484d" stroke="white" stroke-width="2.5"/>
    <circle cx="17" cy="16" r="5.5" fill="white"/>
  </svg>`;
const destinationIcon = L.divIcon({
  className: "",
  iconSize: [PIN_W, PIN_H],
  // The pin's tip sits on the spot.
  iconAnchor: [PIN_W / 2, PIN_H - 2],
  html: PIN_SVG,
});
/** Car view: over the map markers' overlay (400), under the popup card. */
const CAR_VIEW_PIN_Z = 500;

/**
 * The GPS route (only the part still ahead of the car) and its destination pin.
 * On the dashboard and cluster maps it shows the navigation in progress; on the expanded map (`preview`) it shows the
 * destination being picked and its route, or else the navigation in progress.
 */
export function RouteLayer({ projection, preview = false }: { projection: MapProjection; preview?: boolean }) {
  const { destination, route } = useNavigationStore(
    useShallow((s) => {
      const destination = preview ? (s.selected ?? s.active) : s.active;
      return { destination, route: destination && s.route?.destinationId === destination.id ? s.route : null };
    }),
  );

  const line = useMemo(() => route?.points.map(imageToLatLng) ?? [], [route]);
  const target = useMemo(() => (destination ? imageToLatLng(destination.image) : null), [destination]);
  const carView = useCarView();
  const pinItems = useMemo(() => (destination ? [{ id: destination.id, image: destination.image }] : []), [destination]);
  const end = line[line.length - 1];
  // Only when the destination is off the road by a visible amount (in image pixels). Memoised: a new array redraws it.
  const connector = useMemo(
    () => (target && end && Math.hypot(target.lat - end.lat, target.lng - end.lng) > 2 ? [end, target] : null),
    [target, end],
  );

  if (!destination || !target) return null;
  return (
    <>
      {line.length >= 2 && (
        <>
          <Polyline positions={line} pathOptions={ROUTE_CASING} interactive={false} />
          <Polyline positions={line} pathOptions={ROUTE_CORE} interactive={false} />
        </>
      )}
      {connector && <Polyline positions={connector} pathOptions={CONNECTOR} interactive={false} />}
      {route && route.points.length > 0 && <CarConnector projection={projection} routeStart={route.points[0]} />}
      {carView?.active ? (
        // Drawn flat over the tilted map, so it looks as on the north-up map (see CarViewOverlay).
        <CarViewOverlay items={pinItems} zIndex={CAR_VIEW_PIN_Z}>
          {() => (
            <div
              className="-translate-x-1/2"
              style={{ marginTop: -(PIN_H - 2) }}
              dangerouslySetInnerHTML={{ __html: PIN_SVG }}
            />
          )}
        </CarViewOverlay>
      ) : (
        <Marker position={target} icon={destinationIcon} interactive={false} keyboard={false} zIndexOffset={500} />
      )}
    </>
  );
}

/** Image pixels (about 15 m): closer than this the car is on the route and needs no connector. */
const CAR_CONNECTOR_MIN_PX = 6;
/**
 * The connector follows the car in steps this big (metres), not with every packet: each change redraws the line, and
 * a step this small doesn't show at the car's end of the line (under the car marker).
 */
const CAR_CONNECTOR_STEP_M = 2;

/** Dashed line from a car that is off the road (or has left the route) to where the route starts. */
function CarConnector({ projection, routeStart }: { projection: MapProjection; routeStart: ImagePoint }) {
  const position = useTelemetryStore(
    useShallow((s) =>
      s.packet?.positionX !== undefined && s.packet.positionZ !== undefined
        ? {
            x: Math.round(s.packet.positionX / CAR_CONNECTOR_STEP_M) * CAR_CONNECTOR_STEP_M,
            z: Math.round(s.packet.positionZ / CAR_CONNECTOR_STEP_M) * CAR_CONNECTOR_STEP_M,
          }
        : null,
    ),
  );
  const car = useMemo(() => (position ? projection.project(position) : null), [position, projection]);
  const positions = useMemo(
    () => (car ? [imageToLatLng(car), imageToLatLng(routeStart)] : null),
    [car, routeStart],
  );
  if (!car || !positions || Math.hypot(car.x - routeStart.x, car.y - routeStart.y) < CAR_CONNECTOR_MIN_PX) return null;
  return <Polyline positions={positions} pathOptions={CONNECTOR} interactive={false} />;
}
