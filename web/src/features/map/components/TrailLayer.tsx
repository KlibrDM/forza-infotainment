import { useMemo } from "react";
import { Polyline } from "react-leaflet";

import type { MapProjection } from "@/features/map/hooks/useMapProjection";
import { imageToLatLng } from "@/features/map/lib/coords";
import { useTelemetryStore } from "@/stores/telemetryStore";

/** Breadcrumb of the recently driven path. */
export function TrailLayer({ projection }: { projection: MapProjection }) {
  const trail = useTelemetryStore((s) => s.trail);

  const positions = useMemo(
    () =>
      trail.flatMap((w) => {
        const p = projection.project(w);
        return p ? [imageToLatLng(p)] : [];
      }),
    [trail, projection],
  );

  if (positions.length < 2) return null;
  return (
    <Polyline
      positions={positions}
      pathOptions={{ color: "#3e6ae1", weight: 4, opacity: 0.55, lineCap: "round", lineJoin: "round" }}
      interactive={false}
    />
  );
}
