import { useQuery } from "@tanstack/react-query";

import { getTopRadioStations } from "@/api/radioBrowser";
import { queryKeys } from "@/hooks/queries/queryKeys";

/** Top stations (by votes) of a country from radio-browser.info. */
export function useRadioStationsQuery(countryCode: string | null) {
  return useQuery({
    queryKey: queryKeys.radio.stations(countryCode ?? ""),
    queryFn: ({ signal }) => getTopRadioStations(countryCode!, signal),
    staleTime: 30 * 60 * 1000,
    enabled: !!countryCode,
  });
}
