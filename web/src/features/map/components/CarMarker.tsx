import L from "leaflet";
import { useEffect, useMemo, useRef, useState } from "react";
import { Marker, useMap, useMapEvents } from "react-leaflet";
import { useShallow } from "zustand/react/shallow";

import type { MapProjection } from "@/features/map/hooks/useMapProjection";
import { imageToLatLng } from "@/features/map/lib/coords";
import { unwrapAngle } from "@/features/map/lib/heading";
import { useTelemetryStore } from "@/stores/telemetryStore";

const ICON_SIZE = 44;
/** From this map zoom up, the marker is drawn slightly bigger so it stays prominent on the enlarged map. */
const LARGE_MARKER_MIN_ZOOM = 1.5;
const LARGE_MARKER_SCALE = 1.25;

const carIcon = L.divIcon({
  className: "",
  iconSize: [ICON_SIZE, ICON_SIZE],
  iconAnchor: [ICON_SIZE / 2, ICON_SIZE / 2],
  html: `
    <div class="car-marker" style="width:${ICON_SIZE}px;height:${ICON_SIZE}px">
      <svg viewBox="0 0 44 44" width="${ICON_SIZE}" height="${ICON_SIZE}">
        <circle cx="22" cy="22" r="20" fill="rgba(62,106,225,0.22)"/>
        <path d="M22 6 L33 34 L22 28 L11 34 Z" fill="#3e6ae1" stroke="white" stroke-width="2.5" stroke-linejoin="round"/>
      </svg>
    </div>`,
});

/**
 * Live car position. Heading and size are applied through CSS variables to avoid re-creating the icon. In the car
 * view the CSS turns the marker with the map's own angle instead (`--map-heading`, see CarCentricFrame).
 */
export function CarMarker({ projection }: { projection: MapProjection }) {
  const position = useTelemetryStore(
    useShallow((s) =>
      s.packet?.positionX !== undefined && s.packet.positionZ !== undefined
        ? { x: s.packet.positionX, z: s.packet.positionZ, yaw: s.packet.yaw }
        : null,
    ),
  );
  const markerRef = useRef<L.Marker>(null);
  // Continuous (unwrapped) heading, so the angle never jumps by 360° when the car faces south.
  const angleRef = useRef(0);
  const map = useMap();
  const [large, setLarge] = useState(() => map.getZoom() >= LARGE_MARKER_MIN_ZOOM);
  useMapEvents({ zoomend: () => setLarge(map.getZoom() >= LARGE_MARKER_MIN_ZOOM) });

  const placement = useMemo(() => {
    if (!position) return null;
    const image = projection.project(position);
    return image ? { latLng: imageToLatLng(image), heading: projection.heading(position.yaw) } : null;
  }, [position, projection]);

  useEffect(() => {
    const el = markerRef.current?.getElement()?.querySelector<HTMLElement>(".car-marker");
    if (placement) angleRef.current = unwrapAngle(angleRef.current, placement.heading);
    el?.style.setProperty("--heading", `${angleRef.current}deg`);
    el?.style.setProperty("--marker-scale", String(large ? LARGE_MARKER_SCALE : 1));
  }, [placement, large]);

  if (!placement) return null;
  return (
    <Marker ref={markerRef} position={placement.latLng} icon={carIcon} interactive={false} zIndexOffset={1000} keyboard={false} />
  );
}
