import type { CalibrationData } from "@/lib/map/calibration";
import { WEEK_MS, type Season, type SeasonSchedule } from "@/lib/map/season";
import type { MapViewMode } from "@/stores/settingsStore";

/** Leaflet zoom levels: 0 = 1:1 image pixels, each +1 doubles the size, negative = zoomed out. Multiples of 0.25. */
export type ViewZoom = {
  min: number;
  max: number;
  /** Applied when the app starts and whenever the map switches to this view. */
  initial: number;
};

export type MapConfig = {
  /** Change the id whenever you swap the image - calibrations are stored per map id. */
  id: string;
  name: string;
  /** Served from /public. Any format the browser can show (jpg/png/webp/svg). */
  imageUrl: string;
  /**
   * Optional image per season, each with the same pixel size and layout as `imageUrl` (they share the map's id and
   * calibration). When set, the map shows season buttons and can follow `SEASON_SCHEDULE`.
   */
  seasonImages?: Record<Season, string>;
  /** Intrinsic pixel size of the image. Calibration points use these pixel coordinates. */
  width: number;
  height: number;
  /** Zoom limits per view mode (north-up and car-centric). Calibration uses the north-up limits. */
  zoom: Record<MapViewMode, ViewZoom>;
};

/**
 * HOW TO USE YOUR OWN MAP
 * 1. Put the image in `web/public/maps/` (e.g. fh6-map.webp).
 * 2. Update `imageUrl`, `width`, `height` and give it a new `id`.
 * 3. Open the app, tap the calibrate button on the map and add 3+ reference points.
 * 4. Use "Export" in the calibration panel and paste the JSON into
 *    DEFAULT_CALIBRATION below so every device gets it out of the box.
 */
/**
 * Generated stand-in map that ships with the repository (tools/make_placeholder_map.py).
 * World (0, 0) is the image centre and the 4096 px image spans 10 km (0.4096 px per metre).
 */
export const PLACEHOLDER_MAP_CONFIG: MapConfig = {
  id: "placeholder-v1",
  name: "Placeholder map",
  imageUrl: "/maps/placeholder.svg",
  width: 4096,
  height: 4096,
  zoom: {
    north: { min: -1, max: 2, initial: 0.5 },
    car: { min: 0, max: 2.5, initial: 1.5 },
  },
};

export const PLACEHOLDER_CALIBRATION: CalibrationData = {
  version: 1,
  mapId: PLACEHOLDER_MAP_CONFIG.id,
  method: "auto",
  mirror: true,
  headingOffsetDeg: 0,
  points: [
    { id: "origin", label: "Origin", world: { x: 0, z: 0 }, image: { x: 2048, y: 2048 } },
    { id: "east", label: "East edge", world: { x: 5000, z: 0 }, image: { x: 4096, y: 2048 } },
    { id: "north", label: "North edge", world: { x: 0, z: 5000 }, image: { x: 2048, y: 0 } },
  ],
};

/**
 * Active map: one 8192 x 8192 WebP per season, shipped in web/public/maps, all with the same layout.
 * The id is still "autumn-v1" (the first image) so shipped and saved calibrations keep working for every season.
 * Set this to PLACEHOLDER_MAP_CONFIG to use the generated placeholder instead.
 */
export const MAP_CONFIG: MapConfig = {
  id: "autumn-v1",
  name: "Season map",
  imageUrl: "/maps/autumn.webp",
  seasonImages: {
    spring: "/maps/spring.webp",
    summer: "/maps/summer.webp",
    autumn: "/maps/autumn.webp",
    winter: "/maps/winter.webp",
  },
  width: 8192,
  height: 8192,
  zoom: {
    north: { min: -1, max: 2, initial: 0.5 },
    car: { min: 0.5, max: 2.5, initial: 1.5 },
  },
};

/** Calibration shipped for the active map (exported from the in-app calibration panel). */
export const DEFAULT_CALIBRATION: CalibrationData = {
  version: 1,
  mapId: "autumn-v1",
  points: [
    {
      id: "pmwl77dt50",
      world: {
        x: -5116.7,
        z: 106.5,
      },
      image: {
        x: 2762.8,
        y: 3958.5,
      },
    },
    {
      id: "pmwl77y5y1",
      world: {
        x: 1225.5,
        z: -448.5,
      },
      image: {
        x: 5123,
        y: 4166,
      },
    },
    {
      id: "pmwl7anxj2",
      world: {
        x: 1129,
        z: 6046.6,
      },
      image: {
        x: 5086.6,
        y: 1749.9,
      },
    },
  ],
  method: "auto",
  mirror: true,
  headingOffsetDeg: 0,
};

/**
 * The game's season rotation, used by the map's "Auto" season: a new season every Thursday at 14:30 UTC, in the order
 * spring, summer, autumn, winter. Anchored on a known change (autumn started on 2026-12-10); if the game ever shifts
 * the rotation, update the anchor to any later change.
 */
export const SEASON_SCHEDULE: SeasonSchedule = {
  anchorMs: Date.UTC(2026, 11, 10, 14, 30), // months are 0-based: 11 = December
  anchorSeason: "autumn",
  periodMs: WEEK_MS,
};

/** Every shipped calibration, looked up by map id. */
export const SHIPPED_CALIBRATIONS: CalibrationData[] = [DEFAULT_CALIBRATION, PLACEHOLDER_CALIBRATION];
