/**
 * Pages of the app (react-router). The dashboard is the infotainment shell (map, details, dock screens); every other
 * page replaces it completely. Headless services stay mounted at the root on every page (`App.tsx`).
 * The host's static handler serves the app for any path without a file extension, so these work on reload.
 */
export const DASHBOARD_PATH = "/";
export const CLUSTER_ROUTE = "/cluster/:clusterId";

/** Page of one instrument cluster. */
export const clusterPath = (id: string) => `/cluster/${encodeURIComponent(id)}`;
