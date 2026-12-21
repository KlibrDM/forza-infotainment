import L from "leaflet";
import { useMemo } from "react";
import { Marker, Polyline } from "react-leaflet";
import { useShallow } from "zustand/react/shallow";

import type { MapProjection } from "@/features/map/hooks/useMapProjection";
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
const destinationIcon = L.divIcon({
  className: "",
  iconSize: [PIN_W, PIN_H],
  // The pin's tip sits on the spot.
  iconAnchor: [PIN_W / 2, PIN_H - 2],
  // `map-upright` keeps it pointing down the screen in the car view, turning around its tip (see index.css).
  html: `
    <div class="map-upright" style="width:${PIN_W}px;height:${PIN_H}px;transform-origin:${PIN_W / 2}px ${PIN_H - 2}px">
      <svg viewBox="0 0 34 44" width="${PIN_W}" height="${PIN_H}" style="filter: drop-shadow(0 2px 3px rgba(0,0,0,.45))">
        <path d="M17 42 C17 42 3 26 3 16 A14 14 0 0 1 31 16 C31 26 17 42 17 42 Z" fill="#e5484d" stroke="white" stroke-width="2.5"/>
        <circle cx="17" cy="16" r="5.5" fill="white"/>
      </svg>
    </div>`,
});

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
  const end = line[line.length - 1];
  // Only when the destination is off the road by a visible amount (in image pixels).
  const connector = target && end && Math.hypot(target.lat - end.lat, target.lng - end.lng) > 2 ? [end, target] : null;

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
      <Marker position={target} icon={destinationIcon} interactive={false} keyboard={false} zIndexOffset={500} />
    </>
  );
}

/** Image pixels (about 15 m): closer than this the car is on the route and needs no connector. */
const CAR_CONNECTOR_MIN_PX = 6;

/** Dashed line from a car that is off the road (or has left the route) to where the route starts. */
function CarConnector({ projection, routeStart }: { projection: MapProjection; routeStart: ImagePoint }) {
  const position = useTelemetryStore(
    useShallow((s) =>
      s.packet?.positionX !== undefined && s.packet.positionZ !== undefined
        ? { x: s.packet.positionX, z: s.packet.positionZ }
        : null,
    ),
  );
  const car = position ? projection.project(position) : null;
  if (!car || Math.hypot(car.x - routeStart.x, car.y - routeStart.y) < CAR_CONNECTOR_MIN_PX) return null;
  return <Polyline positions={[imageToLatLng(car), imageToLatLng(routeStart)]} pathOptions={CONNECTOR} interactive={false} />;
}
