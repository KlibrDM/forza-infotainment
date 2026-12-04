export const SCREEN_IDS = [
  "vehicle",
  "stats",
  "dragy",
  "car-stats",
  "media",
  "phone",
  "calendar",
  "camera",
  "apps",
  "settings",
] as const;

export type ScreenId = (typeof SCREEN_IDS)[number];

/** Which part of the layout a screen covers. The gear rail and dock stay visible. */
export type ScreenCoverage = "map" | "map-and-details";
