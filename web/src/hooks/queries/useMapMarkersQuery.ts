import { useQuery } from "@tanstack/react-query";

import { getMapMarkers } from "@/api/markers";
import { MARKERS_URL } from "@/config/markers";
import { queryKeys } from "@/hooks/queries/queryKeys";

/** The community map markers (Settings → Features → Map markers), loaded once when first needed and kept. */
export function useMapMarkersQuery({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.map.markers(MARKERS_URL),
    queryFn: ({ signal }) => getMapMarkers(MARKERS_URL, signal),
    enabled,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: 1,
  });
}
