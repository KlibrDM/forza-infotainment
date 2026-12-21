import type { ImagePoint } from "@/lib/map/calibration";

/** The road file as `tools/make_road_network.py` writes it (`public/maps/roads.json`). */
export type RoadFile = {
  version: 1;
  /** `MAP_CONFIG.id` of the map whose pixels the roads use. */
  mapId: string;
  width: number;
  height: number;
  /** Coordinate steps per pixel. */
  scale: number;
  /** Per road: the first point absolute, then each point as the difference from the one before, in 1/scale px. */
  roads: number[][];
};

/** Decoded roads: polylines in map image pixels. */
export type RoadNetwork = {
  mapId: string;
  roads: ImagePoint[][];
};

/** Checks and decodes a road file. Throws on anything unexpected, so a broken file never builds a half graph. */
export function decodeRoadFile(data: unknown): RoadNetwork {
  const file = data as Partial<RoadFile> | null;
  if (!file || typeof file !== "object" || file.version !== 1) throw new Error("Unsupported road file version");
  if (typeof file.mapId !== "string") throw new Error("Road file has no map id");
  const scale = file.scale;
  if (typeof scale !== "number" || !(scale > 0)) throw new Error("Road file has no valid scale");
  if (!Array.isArray(file.roads)) throw new Error("Road file has no roads");

  const roads = file.roads.map((flat) => {
    if (!Array.isArray(flat) || flat.length < 4 || flat.length % 2) throw new Error("Malformed road in road file");
    const points: ImagePoint[] = [];
    let x = 0;
    let y = 0;
    for (let i = 0; i < flat.length; i += 2) {
      const dx = flat[i];
      const dy = flat[i + 1];
      if (!Number.isFinite(dx) || !Number.isFinite(dy)) throw new Error("Malformed road in road file");
      x += dx;
      y += dy;
      points.push({ x: x / scale, y: y / scale });
    }
    return points;
  });
  return { mapId: file.mapId, roads };
}
