import { useQuery } from "@tanstack/react-query";

import { getStatsCars } from "@/api/cars";
import { queryKeys } from "@/hooks/queries/queryKeys";

/** Cars that have saved records, for the Car stats car filter. Saves through `useSaveCarStatsMutation` invalidate it. */
export function useStatsCarsQuery() {
  return useQuery({
    queryKey: queryKeys.stats.cars(),
    queryFn: ({ signal }) => getStatsCars(signal),
    staleTime: 30_000,
    retry: 1,
  });
}
