import { queryOptions, useQuery } from "@tanstack/react-query";

import { getCar } from "@/api/cars";
import { queryKeys } from "@/hooks/queries/queryKeys";

/** Query options for one car, shared by `useCarQuery` and code that needs fresh data outside React (`fetchQuery`). */
export const carQueryOptions = (ordinal: number) =>
  queryOptions({
    queryKey: queryKeys.cars.detail(ordinal),
    queryFn: ({ signal }) => getCar(ordinal, signal),
    staleTime: 60_000,
    // An older host without the car API answers 404: fall back to "Car #N" quietly.
    retry: 1,
  });

/**
 * Name and records for a car ordinal. Disabled for ordinal 0 (no car). Records only change when the web app saves
 * them, and `useSaveCarStatsMutation` updates this query with the stored values, so no polling is needed.
 */
export function useCarQuery(ordinal: number | undefined) {
  const valid = ordinal !== undefined && ordinal > 0;
  return useQuery({ ...carQueryOptions(ordinal ?? 0), enabled: valid });
}
