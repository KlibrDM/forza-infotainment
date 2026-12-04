import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { getStatsPage } from "@/api/cars";
import { queryKeys } from "@/hooks/queries/queryKeys";
import type { StatsQueryParams } from "@/types/cars";

/**
 * One page of the Car stats table. Keeps showing the previous page while the next one loads, so paging, sorting and
 * filtering never flash an empty table. Saves through `useSaveCarStatsMutation` invalidate it.
 */
export function useStatsPageQuery(params: StatsQueryParams, enabled = true) {
  return useQuery({
    queryKey: queryKeys.stats.page(params),
    queryFn: ({ signal }) => getStatsPage(params, signal),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: 1,
    enabled,
  });
}
