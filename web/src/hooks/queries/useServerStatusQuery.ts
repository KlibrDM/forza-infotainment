import { useQuery } from "@tanstack/react-query";

import { getServerStatus } from "@/api/server";
import { queryKeys } from "@/hooks/queries/queryKeys";

/** Host app status (LAN URLs, UDP listener state). Polled while mounted. */
export function useServerStatusQuery({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.server.status(),
    queryFn: ({ signal }) => getServerStatus(signal),
    refetchInterval: 10_000,
    enabled,
  });
}
