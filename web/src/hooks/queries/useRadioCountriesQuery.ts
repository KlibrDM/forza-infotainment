import { useQuery } from "@tanstack/react-query";

import { getRadioCountries } from "@/api/radioBrowser";
import { queryKeys } from "@/hooks/queries/queryKeys";

/** Countries from radio-browser.info. The list barely changes, so it is cached for the session. */
export function useRadioCountriesQuery({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.radio.countries(),
    queryFn: ({ signal }) => getRadioCountries(signal),
    staleTime: 24 * 60 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
    enabled,
  });
}
