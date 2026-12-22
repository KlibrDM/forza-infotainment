import L from "leaflet";
import { Navigation, X } from "lucide-react";
import { memo, useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Marker, useMap, useMapEvents } from "react-leaflet";

import { Button } from "@/components/ui/button";
import { markerStyle } from "@/config/markers";
import { MarkerBadge } from "@/features/markers/components/MarkerBadge";
import type { MapProjection } from "@/features/map/hooks/useMapProjection";
import { CarViewOverlay } from "@/features/map/components/CarViewOverlay";
import { useCarView } from "@/features/map/lib/carViewContext";
import { imageToLatLng } from "@/features/map/lib/coords";
import { useMapMarkersQuery } from "@/hooks/queries";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { ImagePoint } from "@/lib/map/calibration";
import { markerDestinationName, markerTypes, markerWorld, type MapMarker } from "@/lib/markers/markers";
import { cn } from "@/lib/utils";
import { useMarkerStore } from "@/stores/markerStore";
import { useNavigationStore } from "@/stores/navigationStore";
import { useUiStore } from "@/stores/uiStore";

/** Hit target (touch) around the visible dot, in screen pixels. */
const HIT = 44;
/** Below the car, the GPS pin and everything else on the marker pane (Leaflet stacks markers by screen y + offset). */
const MARKER_Z = -100_000;
const POPUP_Z = 100_000;
/** Car view overlay: over the map, under the GPS pin's overlay and the popup card. */
const CAR_VIEW_Z = 400;
/**
 * From this screen width (Tailwind's 2xl), with no dock screen open, the dashboard map is wide enough for the car
 * view's popup card to sit at the top centre, between the season buttons and the map buttons.
 */
const WIDE_SCREEN_QUERY = "(min-width: 1536px)";

/**
 * On the flat map, markers within this share of the view's size beyond its edges are on the map; the rest are left
 * out until the view comes near them, so a pan rarely shows one appear.
 */
const KEEP_AROUND_VIEW = 0.5;

const symbolId = (prefix: string, type: string) => `${prefix}-${type.replace(/[^a-zA-Z0-9_-]/g, "_")}`;

/**
 * One icon per type, so every marker of a type shares one small HTML string: a white rounded square holding the type's
 * image, or its lucide icon in the type's colour (drawn from the layer's symbol sprite) when it has none.
 */
function markerIcon(type: string, prefix: string, selected = false) {
  const { image, color } = markerStyle(type);
  const glyph = image
    ? `<img src="${image}" alt="" draggable="false">`
    : `<svg aria-hidden="true" style="color:${color}"><use href="#${symbolId(prefix, type)}"/></svg>`;
  return L.divIcon({
    className: "",
    iconSize: [HIT, HIT],
    iconAnchor: [HIT / 2, HIT / 2],
    html: `<div class="map-marker-hit"><span class="map-marker${selected ? " map-marker-selected" : ""}">${glyph}</span></div>`,
  });
}

/** The same marker as `markerIcon`, as a button for the car view's overlay (`CarViewOverlay`), centred on its spot. */
function OverlayMarker({
  marker,
  prefix,
  selected,
  onSelect,
}: {
  marker: MapMarker;
  prefix: string;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  const { image, color } = markerStyle(marker.markerType);
  return (
    <button
      type="button"
      title={marker.markerLabel}
      aria-label={marker.markerLabel}
      onClick={() => onSelect(marker.id)}
      className="map-marker-hit pointer-events-auto -translate-x-1/2 -translate-y-1/2"
    >
      <span className={cn("map-marker", selected && "map-marker-selected")}>
        {image ? (
          <img src={image} alt="" draggable={false} />
        ) : (
          <svg aria-hidden style={{ color }}>
            <use href={`#${symbolId(prefix, marker.markerType)}`} />
          </svg>
        )}
      </span>
    </button>
  );
}

/** The lucide icons of the types without an image, as SVG symbols, referenced by `markerIcon` and `OverlayMarker`. */
function MarkerSymbols({ prefix, types }: { prefix: string; types: string[] }) {
  return (
    <svg aria-hidden width={0} height={0} style={{ position: "absolute", overflow: "hidden" }}>
      {types.map((type) => {
        const { icon: Icon, image } = markerStyle(type);
        if (image) return null;
        return (
          <symbol key={type} id={symbolId(prefix, type)} viewBox="0 0 24 24">
            <Icon size={24} />
          </symbol>
        );
      })}
    </svg>
  );
}

type Placed = { id: string; marker: MapMarker; image: ImagePoint; position: L.LatLng };

const MarkerPoint = memo(function MarkerPoint({
  placed,
  icon,
  selected,
  onSelect,
}: {
  placed: Placed;
  icon: L.DivIcon;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  const handlers = useMemo<L.LeafletEventHandlerFnMap>(
    () => ({
      click: (e) => {
        L.DomEvent.stopPropagation(e);
        onSelect(placed.marker.id);
      },
    }),
    [onSelect, placed.marker.id],
  );
  return (
    <Marker
      position={placed.position}
      icon={icon}
      title={placed.marker.markerLabel}
      alt={placed.marker.markerLabel}
      keyboard={false}
      zIndexOffset={selected ? MARKER_Z / 2 : MARKER_Z}
      eventHandlers={handlers}
    />
  );
});

/**
 * The items within (and `KEEP_AROUND_VIEW` around) the map's view, kept up to date as the map moves; renders again
 * only when that set changes. Every Leaflet marker is its own element (and GPU layer, with its own transform), so
 * hundreds of them cost slow devices memory and time on every frame even when off screen.
 */
function useInView(items: readonly Placed[], enabled: boolean): readonly Placed[] {
  const map = useMap();
  const [shown, setShown] = useState<readonly Placed[]>([]);
  const shownRef = useRef<readonly Placed[]>([]);

  // Before paint, so markers don't blink out when the list or the view mode changes.
  useLayoutEffect(() => {
    if (!enabled) return;
    let first = true;
    const update = () => {
      const size = map.getSize();
      const pad = size.multiplyBy(KEEP_AROUND_VIEW);
      const bounds = L.latLngBounds(
        map.containerPointToLatLng(pad.multiplyBy(-1)),
        map.containerPointToLatLng(size.add(pad)),
      );
      const next = items.filter((p) => bounds.contains(p.position));
      const last = shownRef.current;
      // The map follows the car with a move on every frame: only re-render when the set actually changes.
      if (!first && next.length === last.length && next.every((p, i) => p === last[i])) return;
      first = false;
      shownRef.current = next;
      setShown(next);
    };
    update();
    map.on("moveend zoomend resize", update);
    return () => {
      map.off("moveend zoomend resize", update);
    };
  }, [items, enabled, map]);

  return enabled ? shown : items;
}

/**
 * Community map markers (Settings → Features → Map markers) of the types the marker menu shows. Placed through the
 * calibration (marker -> world -> map), like the car, so they line up with where the car is in the game. A tap shows
 * the marker's popup; a tap on the map closes it. With `navigate` (GPS navigation on), the popup's Navigate here
 * starts navigating to the marker. In the car view they are drawn flat over the tilted map (`CarViewOverlay`), so they
 * look as on the north-up map, and the popup shows at the top of the map.
 */
export function MarkerLayer({ projection, navigate = false }: { projection: MapProjection; navigate?: boolean }) {
  const { data } = useMapMarkersQuery();
  const hiddenTypes = useMarkerStore((s) => s.hiddenTypes);
  const map = useMap();
  const carView = useCarView();
  const inCarView = carView?.active === true;
  // Symbol ids are document-wide: each map (dashboard, expanded) gets its own.
  const prefix = `map-marker${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const placed = useMemo<Placed[]>(() => {
    if (!data || !projection.result) return [];
    const out: Placed[] = [];
    for (const marker of data.markers) {
      const image = projection.project(markerWorld(data.toWorld, marker));
      if (image) out.push({ id: marker.id, marker, image, position: imageToLatLng(image) });
    }
    return out;
  }, [data, projection]);

  const types = useMemo(() => (data ? markerTypes(data.markers).map((t) => t.type) : []), [data]);
  const icons = useMemo(() => new Map(types.map((type) => [type, markerIcon(type, prefix)])), [types, prefix]);
  const visible = useMemo(() => {
    const hidden = new Set(hiddenTypes);
    return placed.filter((p) => !hidden.has(p.marker.markerType));
  }, [placed, hiddenTypes]);
  const onFlatMap = useInView(visible, !inCarView);
  // A popup closes on its own when its type is hidden.
  const selected = selectedId ? (visible.find((p) => p.marker.id === selectedId) ?? null) : null;
  const selectedIcon = useMemo(
    () => (selected ? markerIcon(selected.marker.markerType, prefix, true) : null),
    [selected, prefix],
  );

  const onSelect = useCallback((id: string) => setSelectedId((current) => (current === id ? null : id)), []);
  useMapEvents({ click: () => setSelectedId(null) });
  // The car view's untilted frame (CarCentricFrame), for the popup.
  const overlay = inCarView ? (carView?.frame ?? null) : null;

  return (
    <>
      {createPortal(<MarkerSymbols prefix={prefix} types={types} />, map.getContainer())}
      {inCarView ? (
        <CarViewOverlay items={visible} zIndex={CAR_VIEW_Z}>
          {(p) => (
            <OverlayMarker marker={p.marker} prefix={prefix} selected={p === selected} onSelect={onSelect} />
          )}
        </CarViewOverlay>
      ) : (
        onFlatMap.map((p) => (
          <MarkerPoint
            key={p.marker.id}
            placed={p}
            icon={p === selected && selectedIcon ? selectedIcon : icons.get(p.marker.markerType)!}
            selected={p === selected}
            onSelect={onSelect}
          />
        ))
      )}
      {selected && (
        <MarkerPopup placed={selected} overlay={overlay} navigate={navigate} onClose={() => setSelectedId(null)} />
      )}
    </>
  );
}

function MarkerCard({
  marker,
  onClose,
  navigate,
  onNavigate,
  className,
}: {
  marker: MapMarker;
  onClose: () => void;
  /** Shows Navigate here. */
  navigate: boolean;
  onNavigate: () => void;
  className?: string;
}) {
  const title = marker.markerLabel || marker.layer;
  return (
    // React handles the card's clicks at the portal's container, inside the Leaflet map, before the click bubbles up
    // to Leaflet: by then a button may have removed the card, so Leaflet can no longer tell the click came from it and
    // takes it for a tap on the map (closing the popup, or dropping a GPS pin on the expanded map). Stop it here.
    <div
      role="dialog"
      aria-label={title}
      onClick={(e) => e.stopPropagation()}
      className={cn(
        "pointer-events-auto w-64 cursor-auto rounded-xl border bg-background p-3 text-foreground shadow-xl animate-in duration-150 fade-in-0 zoom-in-95",
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <MarkerBadge type={marker.markerType} className="mt-0.5" />
        <div className="min-w-0 flex-1 py-1">
          <p className="text-sm leading-tight font-semibold">{title}</p>
          {marker.notes && <p className="mt-1 text-xs break-words text-muted-foreground">{marker.notes}</p>}
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="-mt-1.5 -mr-1.5 flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground active:bg-muted [&_svg]:size-4"
        >
          <X />
        </button>
      </div>
      {navigate && (
        <Button className="mt-2.5 h-11 w-full" onClick={onNavigate}>
          <Navigation /> Navigate here
        </Button>
      )}
    </div>
  );
}

/**
 * The tapped marker's details. On a flat map: above the marker, as a zero-size marker holding a React portal (not a
 * Leaflet popup, which would turn with the map). In the car view the map is tilted, and a card far up the road would
 * be too small to read, so it shows near the top of the map's frame instead (`overlay`), off the tilted map and clear
 * of the map panel's buttons, while the marker itself is highlighted.
 */
function MarkerPopup({
  placed,
  overlay,
  navigate,
  onClose,
}: {
  placed: Placed;
  overlay: Element | null;
  navigate: boolean;
  onClose: () => void;
}) {
  const element = useMemo(() => {
    const el = document.createElement("div");
    // Taps and scrolls on the card must not reach the map (closing the popup, or dropping a GPS pin).
    L.DomEvent.disableClickPropagation(el);
    L.DomEvent.disableScrollPropagation(el);
    return el;
  }, []);
  const icon = useMemo(() => L.divIcon({ className: "", html: element, iconSize: [0, 0], iconAnchor: [0, 0] }), [element]);
  const wideScreen = useMediaQuery(WIDE_SCREEN_QUERY);
  // A screen in split view halves the map; one not in split view covers it (the popup can't be seen then anyway).
  const noScreen = useUiStore((s) => s.activeScreen === null);
  const markerMenuOpen = useUiStore((s) => s.markerMenuOpen);
  // Picked like a landmark and started at once, so the route and the navigation banner work as for any destination.
  // From the expanded map this also closes it, like its Start Navigation does (no-op on the dashboard map).
  const onNavigate = () => {
    const { marker, image } = placed;
    const nav = useNavigationStore.getState();
    nav.selectLandmark({ id: marker.id, name: markerDestinationName(marker), image, category: marker.markerType });
    nav.start();
    onClose();
    useUiStore.getState().setMapExpanded(false);
  };

  if (overlay) {
    // The frame is its own stacking context (its perspective), under the map panel's season buttons (top left) and map
    // buttons (top right), so the card can't go over them and must sit where they aren't. On a wide map, at the top
    // centre between them. Otherwise in the free space below the season buttons (12 px from the top + 48 px tall)
    // and left of the map buttons (44 px wide, 12 px from the edge; with the marker menu open, they move left of it:
    // `BESIDE_PANEL` in MapControls).
    const topCentre = wideScreen && noScreen && !markerMenuOpen;
    return createPortal(
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 z-[1000] flex justify-center",
          topCentre ? "top-3 px-3" : "top-[68px] pl-3",
          !topCentre && (markerMenuOpen ? "pr-[calc(min(360px,100%-1rem)+4.75rem)]" : "pr-16"),
        )}
      >
        <MarkerCard
          marker={placed.marker}
          onClose={onClose}
          navigate={navigate}
          onNavigate={onNavigate}
          className="max-w-full"
        />
      </div>,
      overlay,
    );
  }
  return (
    <>
      <Marker position={placed.position} icon={icon} interactive={false} keyboard={false} zIndexOffset={POPUP_Z} />
      {createPortal(
        <div className="absolute top-0 left-0">
          <MarkerCard
            marker={placed.marker}
            onClose={onClose}
            navigate={navigate}
            onNavigate={onNavigate}
            className="absolute bottom-[20px] left-0 -translate-x-1/2"
          />
        </div>,
        element,
      )}
    </>
  );
}
