import L from "leaflet";

/** Leaflet's renderer internals (undocumented but stable in 1.x) that this renderer relies on. */
type RendererInternals = {
  _map: L.Map | null;
  /** Layer-pixel area the SVG currently covers (the view plus `padding`), set by `_update`. */
  _bounds?: L.Bounds;
  _zoom?: number;
  _update(): void;
};

export interface LazySvgRenderer extends L.SVG {
  /** Changes the padding and, on a map, redraws at once with it. */
  setPadding(padding: number): void;
}

/**
 * An SVG renderer that redraws only when the view has moved out of the area it drew, or zoomed.
 *
 * Leaflet's own renderer redraws on every `moveend`: it moves the SVG, gives it a new viewBox and rewrites every
 * path. That is fine after a drag, but the map follows the car with a move on every frame, so the browser repainted
 * the whole SVG (the route, trail and connectors; in the car view an SVG thousands of pixels across) on every frame,
 * which slow phones and tablets can't keep up with. Here, as long as the view is inside the drawn area (the view
 * plus `padding` on each side when it was drawn), the SVG is left alone and simply moves with the map pane, which the
 * GPU does for free. Lines that change (setLatLngs) still redraw as usual.
 */
const LazySvgClass = L.SVG.extend({
  getEvents(this: L.SVG) {
    const events = (L.SVG.prototype as unknown as { getEvents(): Record<string, unknown> }).getEvents.call(this);
    return { ...events, moveend: (this as unknown as { _onMoveEnd: () => void })._onMoveEnd };
  },

  _onMoveEnd(this: RendererInternals) {
    const map = this._map;
    if (!map) return;
    if (this._bounds && this._zoom === map.getZoom()) {
      const size = map.getSize();
      const view = L.bounds(map.containerPointToLayerPoint([0, 0]), map.containerPointToLayerPoint(size));
      if (this._bounds.contains(view)) return;
    }
    this._update();
  },

  setPadding(this: RendererInternals & L.SVG, padding: number) {
    this.options.padding = padding;
    if (this._map) this._update();
  },
}) as unknown as new (options?: L.RendererOptions) => LazySvgRenderer;

export function lazySvgRenderer(options?: L.RendererOptions): LazySvgRenderer {
  return new LazySvgClass(options);
}
