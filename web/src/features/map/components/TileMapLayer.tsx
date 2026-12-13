import { useEffect, useRef } from "react";
import { useMap } from "react-leaflet";

import type { MapTiles } from "@/config/map";
import { IMAGE_BOUNDS } from "@/features/map/lib/coords";
import { seamlessTileLayer, type SeamlessTileLayer } from "@/features/map/lib/seamlessTileLayer";

/** The layer never hides itself: the map's own zoom limits apply. */
const LAYER_ZOOM_LIMIT = 20;

type Props = {
  /** Tile URL template with `{x}` and `{y}`. */
  url: string;
  tiles: MapTiles;
  /** Rings of tiles to load around the view (see `SeamlessTileLayerOptions.preloadTiles`). */
  preloadTiles: number;
  /** Called with the url when none of the tiles in view could be loaded (the tiles are missing). */
  onMissing: (url: string) => void;
};

/**
 * The map as tiles: only the tiles in (and just around) the view are loaded and drawn. There is one tile level, at
 * the image's own resolution, and the browser scales it for every zoom, exactly as it scaled the single image before.
 *
 * A new url (season switch) adds a new layer on top and keeps the previous one underneath until the new one has
 * loaded the view, so switching never flashes the bare background (just as an <img> keeps showing its old picture
 * until the new source has loaded).
 */
export function TileMapLayer({ url, tiles, preloadTiles, onMissing }: Props) {
  const map = useMap();
  /** Layers on the map, oldest (bottom) first. */
  const layersRef = useRef<SeamlessTileLayer[]>([]);
  const preloadRef = useRef(preloadTiles);
  const onMissingRef = useRef(onMissing);

  useEffect(() => {
    onMissingRef.current = onMissing;
  }, [onMissing]);

  // Applies from the next view update; switching view always moves the map, which triggers one.
  useEffect(() => {
    preloadRef.current = preloadTiles;
    for (const layer of layersRef.current) layer.options.preloadTiles = preloadTiles;
  }, [preloadTiles]);

  useEffect(() => {
    const layer = seamlessTileLayer(url, {
      tileSize: tiles.size,
      bleed: tiles.bleed,
      preloadTiles: preloadRef.current,
      minNativeZoom: 0,
      maxNativeZoom: 0,
      minZoom: -LAYER_ZOOM_LIMIT,
      maxZoom: LAYER_ZOOM_LIMIT,
      // Only request tiles that exist.
      bounds: IMAGE_BOUNDS,
      // Leaflet's mobile default waits for a drag to end before loading tiles, which shows blank areas meanwhile.
      updateWhenIdle: false,
      // Loaded tiles kept beyond the loaded area; a small buffer caps memory on phones and tablets.
      keepBuffer: 1,
    });

    let loaded = 0;
    let failed = 0;
    layer.on({
      loading: () => {
        loaded = 0;
        failed = 0;
      },
      tileload: () => {
        loaded += 1;
      },
      tileerror: () => {
        failed += 1;
      },
      load: () => {
        const layers = layersRef.current;
        const index = layers.indexOf(layer);
        if (index < 0) return; // already replaced
        // This layer now covers the view: the older ones underneath can go.
        for (const old of layers.slice(0, index)) old.remove();
        layersRef.current = layers.slice(index);
        if (failed > 0 && loaded === 0) onMissingRef.current(url);
      },
    });

    layersRef.current = [...layersRef.current, layer];
    layer.addTo(map);
    // No cleanup: the layer stays until the next one has loaded (see `load`) or the map goes (below).
  }, [map, url, tiles.size, tiles.bleed]);

  useEffect(
    () => () => {
      for (const layer of layersRef.current) layer.remove();
      layersRef.current = [];
    },
    [map],
  );

  return null;
}
