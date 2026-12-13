import L from "leaflet";

export type SeamlessTileLayerOptions = L.TileLayerOptions & {
  /**
   * Pixels each tile file repeats from its neighbours on every side (`tools/make_map_tiles.py --bleed`). Tiles are
   * drawn that much larger, overlapping their neighbours, so no hairline gaps show between them at fractional zoom
   * levels or under the car view's 3D transform. 0 = plain tiles.
   */
  bleed: number;
  /** Extra rings of tiles loaded around the view, so panning and following rarely reveal tiles still loading. */
  preloadTiles: number;
};

export interface SeamlessTileLayer extends L.TileLayer {
  options: SeamlessTileLayerOptions;
}

/** Leaflet's own (undocumented but stable in 1.x) method that decides which pixel area needs tiles. */
type GridLayerInternals = { _getTiledPixelBounds(center: L.LatLng): L.Bounds };
const gridLayer = L.GridLayer.prototype as unknown as GridLayerInternals;

const SeamlessTileLayerClass = L.TileLayer.extend({
  options: { bleed: 0, preloadTiles: 0 },

  _getTiledPixelBounds(this: SeamlessTileLayer, center: L.LatLng): L.Bounds {
    const bounds = gridLayer._getTiledPixelBounds.call(this, center);
    const rings = this.options.preloadTiles;
    if (rings <= 0) return bounds;
    // Bounds are in pixels at the tile zoom, the same unit as the tile size.
    const pad = this.getTileSize().multiplyBy(rings);
    return L.bounds(bounds.getTopLeft().subtract(pad), bounds.getBottomRight().add(pad));
  },
}) as unknown as new (url: string, options: SeamlessTileLayerOptions) => SeamlessTileLayer;

/** A tile layer for tiles cut with a bleed (see `SeamlessTileLayerOptions`). */
export function seamlessTileLayer(url: string, options: SeamlessTileLayerOptions): SeamlessTileLayer {
  const layer = new SeamlessTileLayerClass(url, options);
  // Fired right after Leaflet sizes and places the tile, before it is painted.
  layer.on("tileloadstart", (event: L.TileEvent) => {
    const { bleed } = layer.options;
    if (bleed <= 0) return;
    const size = layer.getTileSize();
    const style = event.tile.style;
    style.width = `${size.x + 2 * bleed}px`;
    style.height = `${size.y + 2 * bleed}px`;
    style.margin = `${-bleed}px 0 0 ${-bleed}px`;
    // leaflet.css blends tiles with `plus-lighter` to hide its own seams; overlapping tiles would add up and brighten.
    style.mixBlendMode = "normal";
  });
  return layer;
}
