import { useEffect } from "react";
import { useMap } from "react-leaflet";

import type { ViewZoom } from "@/config/map";

/**
 * Applies the active view's zoom limits and jumps to its initial zoom whenever the view changes.
 * MapContainer only reads its zoom props on creation, so later changes must go through the map instance.
 */
export function ViewZoomController({ zoom }: { zoom: ViewZoom }) {
  const map = useMap();
  const { min, max, initial } = zoom;

  useEffect(() => {
    // Narrowing the limits clamps (and animates) the current zoom, so widen them, jump, then narrow:
    // by then the zoom is already inside the new range.
    map.setMinZoom(Math.min(min, map.getMinZoom()));
    map.setMaxZoom(Math.max(max, map.getMaxZoom()));
    map.setView(map.getCenter(), initial, { animate: false });
    map.setMinZoom(min);
    map.setMaxZoom(max);
  }, [map, min, max, initial]);

  return null;
}
