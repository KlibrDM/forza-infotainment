import { ApiError } from "@/api/http";
import { decodeMarkerFile, type MarkerFile } from "@/lib/markers/markers";

/** The community map markers: a static file of the web app (`MARKERS_URL`), fetched from the page's own origin. */
export async function getMapMarkers(url: string, signal?: AbortSignal): Promise<MarkerFile> {
  const response = await fetch(url, { signal, headers: { Accept: "application/json" } });
  if (!response.ok) throw new ApiError(`${response.status} ${response.statusText}`, response.status);
  return decodeMarkerFile(await response.json());
}
