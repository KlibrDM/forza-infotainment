import type { WorldPoint } from "@/lib/map/calibration";

/**
 * A place on the game map from the community marker list (`public/maps/markers.json`).
 * `mapX` / `mapY` are pixels of the source's own map image (`MarkerFile.image`), not of this app's map:
 * use `markerWorld` to place it.
 */
export type MapMarker = {
  /** Stable UUID. */
  id: string;
  name: string;
  category: string;
  /** What kind of place it is (e.g. `road_race`): picks its icon and colour, and what the marker menu filters by. */
  markerType: string;
  /** Display name of the type ("Road Race"). */
  markerLabel: string;
  /** Group of types ("Road Races"); the marker's popup title. */
  layer: string;
  /** The popup's text. */
  notes: string;
  mapX: number;
  mapY: number;
  percentX: number;
  percentY: number;
};

/** Source map pixels -> world X / Z (metres): `x = a·mapX + b·mapY + c`, `z = d·mapX + e·mapY + f`. */
export type MarkerToWorld = { a: number; b: number; c: number; d: number; e: number; f: number };

export type MarkerFile = {
  version: 1;
  source: string;
  /** Size of the source's map image, the frame of `mapX` / `mapY`. */
  image: { width: number; height: number };
  toWorld: MarkerToWorld;
  markers: MapMarker[];
};

/** One marker type, as the marker menu lists it. */
export type MarkerTypeInfo = {
  type: string;
  label: string;
  layer: string;
  count: number;
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isFiniteNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const text = (v: unknown) => (typeof v === "string" ? v : "");

function decodeMarker(raw: unknown): MapMarker | null {
  if (!isRecord(raw)) return null;
  const { id, markerType, mapX, mapY } = raw;
  if (typeof id !== "string" || !id || typeof markerType !== "string" || !markerType) return null;
  if (!isFiniteNumber(mapX) || !isFiniteNumber(mapY)) return null;
  return {
    id,
    name: text(raw.name),
    category: text(raw.category),
    markerType,
    markerLabel: text(raw.markerLabel) || markerType,
    layer: text(raw.layer),
    notes: text(raw.notes),
    mapX,
    mapY,
    percentX: isFiniteNumber(raw.percentX) ? raw.percentX : 0,
    percentY: isFiniteNumber(raw.percentY) ? raw.percentY : 0,
  };
}

/** Validates a markers file. Malformed markers are skipped (one bad entry must not hide the rest). */
export function decodeMarkerFile(raw: unknown): MarkerFile {
  if (!isRecord(raw) || raw.version !== 1) throw new Error("Unsupported markers file");
  const { image, toWorld } = raw;
  if (!isRecord(image) || !isFiniteNumber(image.width) || !isFiniteNumber(image.height)) {
    throw new Error("Markers file has no image size");
  }
  if (!isRecord(toWorld) || !(["a", "b", "c", "d", "e", "f"] as const).every((k) => isFiniteNumber(toWorld[k]))) {
    throw new Error("Markers file has no world transform");
  }
  const markers = Array.isArray(raw.markers) ? raw.markers.map(decodeMarker).filter((m) => m !== null) : [];
  return {
    version: 1,
    source: text(raw.source),
    image: { width: image.width, height: image.height },
    toWorld: toWorld as MarkerToWorld,
    markers,
  };
}

/** Where a marker is in the game world. */
export function markerWorld(toWorld: MarkerToWorld, marker: Pick<MapMarker, "mapX" | "mapY">): WorldPoint {
  const { a, b, c, d, e, f } = toWorld;
  return { x: a * marker.mapX + b * marker.mapY + c, z: d * marker.mapX + e * marker.mapY + f };
}

/**
 * Every marker type in the list with its marker count, sorted by layer, then label. Layers follow `layerOrder`
 * (ignoring case); layers not in it come after those, alphabetically.
 */
export function markerTypes(markers: readonly MapMarker[], layerOrder: readonly string[] = []): MarkerTypeInfo[] {
  const byType = new Map<string, MarkerTypeInfo>();
  for (const m of markers) {
    const info = byType.get(m.markerType);
    if (info) info.count += 1;
    else byType.set(m.markerType, { type: m.markerType, label: m.markerLabel, layer: m.layer, count: 1 });
  }
  const rank = new Map(layerOrder.map((layer, i) => [layer.toLowerCase(), i]));
  const rankOf = (layer: string) => rank.get(layer.toLowerCase()) ?? layerOrder.length;
  return [...byType.values()].sort(
    (a, b) => rankOf(a.layer) - rankOf(b.layer) || a.layer.localeCompare(b.layer) || a.label.localeCompare(b.label),
  );
}

/** Types grouped by layer, in `markerTypes` order. */
export function groupByLayer(types: readonly MarkerTypeInfo[]): { layer: string; types: MarkerTypeInfo[] }[] {
  const groups: { layer: string; types: MarkerTypeInfo[] }[] = [];
  for (const info of types) {
    const last = groups[groups.length - 1];
    if (last?.layer === info.layer) last.types.push(info);
    else groups.push({ layer: info.layer, types: [info] });
  }
  return groups;
}

/**
 * A short name for a marker as a GPS destination. `name` is often just the type ("Barn Find") while
 * `notes` names the place ("1971 Nissan Skyline 2000GT-R"), and notes often add details after " - " (targets,
 * prices), which are cut.
 */
export function markerDestinationName(marker: Pick<MapMarker, "name" | "notes" | "markerLabel" | "layer">): string {
  const name = marker.name.trim();
  const notes = marker.notes.trim();
  const generic = !name || name === marker.markerLabel || name === marker.layer;
  // Some notes are only a placeholder with the source's id ("Aftermarket Car marker 174277").
  const usefulNotes = notes && !/\bmarker \d+$/i.test(notes);
  const base = generic && usefulNotes ? notes : name || notes || marker.markerLabel;
  return base.split(" - ")[0].trim() || marker.markerLabel;
}
