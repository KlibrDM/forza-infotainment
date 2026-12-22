import type L from "leaflet";
import { useEffect, useMemo, useState } from "react";
import { Polyline } from "react-leaflet";

import type { MapProjection } from "@/features/map/hooks/useMapProjection";
import { imageToLatLng } from "@/features/map/lib/coords";
import type { WorldPoint } from "@/lib/map/calibration";
import { useTelemetryStore } from "@/stores/telemetryStore";

const TRAIL_STYLE = { color: "#3e6ae1", weight: 4, opacity: 0.55, lineCap: "round", lineJoin: "round" } as const;
/**
 * The trail is redrawn at most this often. Its newest point is behind the car anyway (under the car marker), and
 * every redraw repaints the line, which slow devices felt when it happened with each new point (many times a second).
 */
const REDRAW_MS = 250;

/** Breadcrumb of the recently driven path. */
export function TrailLayer({ projection }: { projection: MapProjection }) {
  const trail = useThrottled(useTelemetryStore((s) => s.trail), REDRAW_MS);

  const positions = useMemo(() => {
    const out: L.LatLng[] = [];
    for (const w of trail) {
      const latLng = projectCached(projection, w);
      if (latLng) out.push(latLng);
    }
    return out;
  }, [trail, projection]);

  if (positions.length < 2) return null;
  return <Polyline positions={positions} pathOptions={TRAIL_STYLE} interactive={false} />;
}

/**
 * Projected trail points, per projection. The trail grows one point at a time and keeps its older points (the same
 * objects), so each point is projected only once.
 */
const projected = new WeakMap<MapProjection, WeakMap<WorldPoint, L.LatLng | null>>();

function projectCached(projection: MapProjection, w: WorldPoint): L.LatLng | null {
  let cache = projected.get(projection);
  if (!cache) {
    cache = new WeakMap();
    projected.set(projection, cache);
  }
  let latLng = cache.get(w);
  if (latLng === undefined) {
    const p = projection.project(w);
    latLng = p ? imageToLatLng(p) : null;
    cache.set(w, latLng);
  }
  return latLng;
}

/** `value`, changing at most once per `ms` (the latest value always shows in the end). */
function useThrottled<T>(value: T, ms: number): T {
  const [shown, setShown] = useState(value);
  const [shownAt, setShownAt] = useState(0);

  useEffect(() => {
    if (Object.is(value, shown)) return;
    const wait = Math.max(0, shownAt + ms - performance.now());
    const timer = window.setTimeout(() => {
      setShown(value);
      setShownAt(performance.now());
    }, wait);
    return () => window.clearTimeout(timer);
  }, [value, shown, shownAt, ms]);

  return shown;
}
