import type { ImagePoint } from "@/lib/map/calibration";

/**
 * Predefined places players can set a GPS route to from the expanded map (tap the marker, then Start navigation).
 * Positions are in the active map's image pixels (`MAP_CONFIG`, 8192 x 8192), the same frame as the road network,
 * so they don't depend on the calibration. Empty for now: add entries here and they show up on the expanded map.
 */
export type Landmark = {
  /** Stable and unique: the navigation remembers its destination by id. */
  id: string;
  name: string;
  image: ImagePoint;
  /** Optional grouping, for later filters (e.g. "festival", "barn-find"). */
  category?: string;
};

export const LANDMARKS: readonly Landmark[] = [];
