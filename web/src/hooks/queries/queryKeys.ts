import type { StatsQueryParams } from "@/types/cars";

/** Central query-key factory - keeps keys consistent for invalidation. */
export const queryKeys = {
  server: {
    all: ["server"] as const,
    status: () => [...queryKeys.server.all, "status"] as const,
  },
  cars: {
    all: ["cars"] as const,
    detail: (ordinal: number) => [...queryKeys.cars.all, "detail", ordinal] as const,
  },
  stats: {
    all: ["stats"] as const,
    page: (params: StatsQueryParams) => [...queryKeys.stats.all, "page", params] as const,
    cars: () => [...queryKeys.stats.all, "cars"] as const,
  },
  radio: {
    all: ["radio"] as const,
    countries: () => [...queryKeys.radio.all, "countries"] as const,
    stations: (countryCode: string) => [...queryKeys.radio.all, "stations", countryCode] as const,
  },
};

export const mutationKeys = {
  registerCar: ["cars", "register"] as const,
  saveCarStats: ["cars", "stats", "save"] as const,
};
