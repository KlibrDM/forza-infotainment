import { useEffect } from "react";
import { useMap, useMapEvents } from "react-leaflet";

import type { MapProjection } from "@/features/map/hooks/useMapProjection";
import { imageToLatLng } from "@/features/map/lib/coords";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";

/** Keeps the car centred while "follow" is on; manual panning turns it off. */
export function FollowController({ projection, enabled }: { projection: MapProjection; enabled: boolean }) {
  const map = useMap();
  const follow = useSettingsStore((s) => s.mapFollowCar) && enabled;
  const setSetting = useSettingsStore((s) => s.set);
  const x = useTelemetryStore((s) => s.packet?.positionX);
  const z = useTelemetryStore((s) => s.packet?.positionZ);

  useMapEvents({
    dragstart: () => setSetting("mapFollowCar", false),
  });

  useEffect(() => {
    if (!follow || x === undefined || z === undefined) return;
    const image = projection.project({ x, z });
    if (image) map.setView(imageToLatLng(image), map.getZoom(), { animate: false });
  }, [follow, x, z, projection, map]);

  return null;
}
