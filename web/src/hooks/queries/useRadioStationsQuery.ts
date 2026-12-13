import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { getRadioStationsPage } from "@/api/radioBrowser";
import { RADIO_STATIONS_PAGE_SIZE } from "@/config/radioBrowser";
import { queryKeys } from "@/hooks/queries/queryKeys";

/**
 * One page (1-based) of a country's stations from radio-browser.info, most voted first. Keeps showing the previous
 * page while the next one loads, so paging never flashes an empty list.
 */
export function useRadioStationsQuery(countryCode: string | null, page: number) {
  return useQuery({
    queryKey: queryKeys.radio.stations(countryCode ?? "", page),
    queryFn: ({ signal }) => getRadioStationsPage(countryCode!, (page - 1) * RADIO_STATIONS_PAGE_SIZE, signal),
    placeholderData: keepPreviousData,
    staleTime: 30 * 60 * 1000,
    enabled: !!countryCode,
  });
}
