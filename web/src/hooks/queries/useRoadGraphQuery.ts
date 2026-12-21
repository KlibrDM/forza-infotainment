import { useQuery } from "@tanstack/react-query";

import { getRoadNetwork } from "@/api/roads";
import { MAP_CONFIG } from "@/config/map";
import { queryKeys } from "@/hooks/queries/queryKeys";
import { buildRoadGraph } from "@/lib/navigation/roadGraph";

/**
 * The active map's routable road graph, loaded and built (about 60 ms) the first time navigation needs it, then kept
 * for the session. Disabled when the map has no road file.
 */
export function useRoadGraphQuery({ enabled = true }: { enabled?: boolean } = {}) {
  const url = MAP_CONFIG.roadsUrl;
  return useQuery({
    queryKey: queryKeys.map.roads(url ?? ""),
    queryFn: async ({ signal }) => {
      const network = await getRoadNetwork(url!, signal);
      if (network.mapId !== MAP_CONFIG.id) {
        throw new Error(`The road file is for map "${network.mapId}", not "${MAP_CONFIG.id}"`);
      }
      return buildRoadGraph(network.roads);
    },
    enabled: enabled && url !== undefined,
    staleTime: Infinity,
    gcTime: Infinity,
    // The graph holds typed arrays and a class instance: keep the object as it is.
    structuralSharing: false,
    retry: 1,
  });
}
