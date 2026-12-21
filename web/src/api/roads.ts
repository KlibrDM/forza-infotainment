import { ApiError } from "@/api/http";
import { decodeRoadFile, type RoadNetwork } from "@/lib/navigation/roadNetwork";

/**
 * The map's road network: a static file of the web app next to the map tiles (`MAP_CONFIG.roadsUrl`), so it is
 * fetched from the page's own origin like the tiles, not from the API base URL.
 */
export async function getRoadNetwork(url: string, signal?: AbortSignal): Promise<RoadNetwork> {
  const response = await fetch(url, { signal, headers: { Accept: "application/json" } });
  if (!response.ok) throw new ApiError(`${response.status} ${response.statusText}`, response.status);
  return decodeRoadFile(await response.json());
}
