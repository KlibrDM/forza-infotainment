import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useMap } from "react-leaflet";

import { projectToCarView } from "@/features/map/lib/carView";
import { useCarView } from "@/features/map/lib/carViewContext";
import { latLngToImage } from "@/features/map/lib/coords";
import type { ImagePoint } from "@/lib/map/calibration";

/** Items this far outside the frame (px) are still drawn, so big ones don't pop in at the edge. */
const MARGIN = 60;

type Item = { id: string; image: ImagePoint };

/**
 * Draws `items` flat over the car view's tilted map, each at the screen spot where the map shows its image point, so
 * they look exactly as on the north-up map: upright, unsquashed and the same size near and far. Only the items on
 * screen are in the DOM; after each turn or move of the map they are moved with one transform each (no React render
 * unless items come into or leave view; unchanged items are not touched). Each item's content is drawn with its anchor at its top-left corner (centre
 * it with `-translate-x-1/2 -translate-y-1/2`, for example). Renders nothing outside an active car view.
 *
 * Drawing these inside the tilted map instead would need them to follow per-frame CSS variables, which makes the
 * browser restyle every marker on every frame: far too slow with hundreds of markers.
 */
export function CarViewOverlay<T extends Item>({
  items,
  zIndex,
  children: render,
}: {
  items: readonly T[];
  zIndex: number;
  children: (item: T) => ReactNode;
}) {
  const map = useMap();
  const carView = useCarView();
  const active = carView?.active === true && carView.frame !== null;
  const [inView, setInView] = useState<readonly T[]>([]);
  const elements = useRef(new Map<string, HTMLElement>());
  const positions = useRef(new Map<string, ImagePoint>());
  const inViewKey = useRef("");

  /** What each element was last given, so unchanged ones are not touched. */
  const written = useRef(new Map<string, { transform: string; zIndex: string }>());

  const apply = useCallback(() => {
    // Nearer (lower on screen) in front. Stacking by rank, not by y itself: a z-index change makes the browser redo
    // the stacking, so it is only written when the order actually changes, not as items glide down the screen.
    const order = [...positions.current].sort((a, b) => a[1].y - b[1].y);
    order.forEach(([id, p], rank) => {
      const element = elements.current.get(id);
      if (!element) return;
      const transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
      const zIndex = String(rank + 1);
      let last = written.current.get(id);
      if (!last || last.transform !== transform) element.style.transform = transform;
      if (!last || last.zIndex !== zIndex) element.style.zIndex = zIndex;
      if (!last) {
        last = { transform, zIndex };
        written.current.set(id, last);
      }
      last.transform = transform;
      last.zIndex = zIndex;
    });
  }, []);

  const place = useCallback(() => {
    if (!carView || !active) return;
    const { width, height } = carView.size();
    const view = {
      center: latLngToImage(map.getCenter()),
      scale: 2 ** map.getZoom(),
      headingDeg: carView.headingDeg(),
      width,
      height,
    };
    const next = new Map<string, ImagePoint>();
    const visible: T[] = [];
    for (const item of items) {
      const p = projectToCarView(item.image, view);
      if (!p || p.x < -MARGIN || p.x > width + MARGIN || p.y < -MARGIN || p.y > height + MARGIN) continue;
      next.set(item.id, p);
      visible.push(item);
    }
    positions.current = next;
    const key = visible.map((item) => item.id).join("|");
    if (key !== inViewKey.current) {
      inViewKey.current = key;
      setInView(visible);
    }
    apply();
  }, [carView, active, items, map, apply]);

  useEffect(() => {
    if (!carView || !active) return;
    place();
    // A frame both moves the map (follow) and then turns it (CarCentricFrame): place once, after both.
    let queued = false;
    let disposed = false;
    const schedule = () => {
      if (queued) return;
      queued = true;
      queueMicrotask(() => {
        queued = false;
        if (!disposed) place();
      });
    };
    const unsubscribe = carView.subscribe(schedule);
    map.on("move zoom resize", schedule);
    return () => {
      disposed = true;
      unsubscribe();
      map.off("move zoom resize", schedule);
    };
  }, [carView, active, map, place]);

  // Items that just came into view: place them before they are painted.
  useLayoutEffect(apply, [inView, apply]);

  if (!active) return null;
  return createPortal(
    <div className="pointer-events-none absolute inset-0" style={{ zIndex }}>
      {inView.map((item) => (
        <div
          key={item.id}
          className="absolute top-0 left-0 will-change-transform"
          ref={(element) => {
            if (!element) return;
            elements.current.set(item.id, element);
            return () => {
              elements.current.delete(item.id);
              written.current.delete(item.id);
            };
          }}
        >
          {render(item)}
        </div>
      ))}
    </div>,
    carView.frame!,
  );
}
