import L from "leaflet";
import { Fragment, useMemo } from "react";
import { CircleMarker, Marker, Polyline, useMapEvents } from "react-leaflet";

import { MAP_CONFIG } from "@/config/map";
import type { MapProjection } from "@/features/map/hooks/useMapProjection";
import { imageToLatLng, latLngToImage } from "@/features/map/lib/coords";
import { selectActiveCalibration, useMapCalibrationStore } from "@/stores/mapCalibrationStore";

const pointIcon = (n: number, selected: boolean) =>
  L.divIcon({
    className: "",
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    html: `<div style="
      width:30px;height:30px;border-radius:9999px;display:grid;place-items:center;
      font:600 13px/1 system-ui,sans-serif;color:white;
      background:${selected ? "#f59e0b" : "#3e6ae1"};
      border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,.45)">${n}</div>`,
  });

/**
 * Map interaction while calibrating:
 *  - click/tap the map to place the selected reference point
 *  - drag a placed point to fine-tune it
 *  - dashed lines show where the current fit projects each point (residual error)
 */
export function CalibrationLayer({ projection }: { projection: MapProjection }) {
  const calibration = useMapCalibrationStore(selectActiveCalibration);
  const selectedId = useMapCalibrationStore((s) => s.selectedPointId);
  const setImagePoint = useMapCalibrationStore((s) => s.setImagePoint);
  const selectPoint = useMapCalibrationStore((s) => s.selectPoint);

  useMapEvents({
    click: (event) => {
      if (!selectedId) return;
      const p = latLngToImage(event.latlng);
      setImagePoint(selectedId, {
        x: Math.round(Math.min(MAP_CONFIG.width, Math.max(0, p.x)) * 10) / 10,
        y: Math.round(Math.min(MAP_CONFIG.height, Math.max(0, p.y)) * 10) / 10,
      });
      // Advance to the next point that still needs a map position.
      const next = calibration.points.find((pt) => pt.id !== selectedId && pt.image === null);
      selectPoint(next?.id ?? null);
    },
  });

  const icons = useMemo(
    () => calibration.points.map((p, i) => pointIcon(i + 1, p.id === selectedId)),
    [calibration.points, selectedId],
  );

  return (
    <>
      {calibration.points.map((point, index) => {
        if (!point.image) return null;
        const placed = imageToLatLng(point.image);
        const projected = projection.result ? projection.project(point.world) : null;
        return (
          <Fragment key={point.id}>
            {projected && (
              <>
                <Polyline
                  positions={[placed, imageToLatLng(projected)]}
                  pathOptions={{ color: "#f59e0b", weight: 2, dashArray: "4 4" }}
                  interactive={false}
                />
                <CircleMarker
                  center={imageToLatLng(projected)}
                  radius={5}
                  pathOptions={{ color: "#f59e0b", weight: 2, fillOpacity: 0 }}
                  interactive={false}
                />
              </>
            )}
            <Marker
              position={placed}
              icon={icons[index]}
              draggable
              eventHandlers={{
                click: () => selectPoint(point.id),
                dragend: (e) => {
                  const p = latLngToImage((e.target as L.Marker).getLatLng());
                  setImagePoint(point.id, { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 });
                },
              }}
            />
          </Fragment>
        );
      })}
    </>
  );
}
