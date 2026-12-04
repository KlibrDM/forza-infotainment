import { useMutation, useQueryClient } from "@tanstack/react-query";

import { saveCarStats } from "@/api/cars";
import { mutationKeys, queryKeys } from "@/hooks/queries/queryKeys";
import type { CarInfo, CarStats, CarStatsUpdate } from "@/types/cars";

export type SaveCarStatsVariables = { ordinal: number; rating: number; stats: CarStatsUpdate };

/** The car's ratings with `row` added or replaced, lowest rating first. */
export function withStatsRow(rows: CarStats[], row: CarStats): CarStats[] {
  return [...rows.filter((r) => r.rating !== row.rating), row].sort((a, b) => a.rating - b.rating);
}

/**
 * Saves records for a car at one rating. On success the car's cached query gets the row the host stored, so what
 * the screen shows is exactly what is in the database, and the Car stats queries are refetched when next used.
 */
export function useSaveCarStatsMutation() {
  const queryClient = useQueryClient();
  return useMutation<CarStats, Error, SaveCarStatsVariables>({
    mutationKey: mutationKeys.saveCarStats,
    mutationFn: ({ ordinal, rating, stats }) => saveCarStats(ordinal, rating, stats),
    onSuccess: (row, { ordinal }) => {
      const key = queryKeys.cars.detail(ordinal);
      if (queryClient.getQueryData<CarInfo>(key)) {
        queryClient.setQueryData<CarInfo>(key, (car) => (car ? { ...car, stats: withStatsRow(car.stats, row) } : car));
      } else {
        void queryClient.invalidateQueries({ queryKey: key }); // not cached yet: load name + stats together
      }
      // The Car stats table and its car list are built from every car's records.
      void queryClient.invalidateQueries({ queryKey: queryKeys.stats.all });
    },
  });
}
