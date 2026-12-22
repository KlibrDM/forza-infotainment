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
  map: {
    all: ["map"] as const,
    roads: (url: string) => [...queryKeys.map.all, "roads", url] as const,
    markers: (url: string) => [...queryKeys.map.all, "markers", url] as const,
  },
  radio: {
    all: ["radio"] as const,
    countries: () => [...queryKeys.radio.all, "countries"] as const,
    stations: (countryCode: string, page: number) => [...queryKeys.radio.all, "stations", countryCode, page] as const,
  },
};

export const mutationKeys = {
  saveCarStats: ["cars", "stats", "save"] as const,
};
