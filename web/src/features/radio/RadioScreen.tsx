import { useState } from "react";

import { CountryList } from "@/features/radio/components/CountryList";
import { NowPlaying } from "@/features/radio/components/NowPlaying";
import { StationList } from "@/features/radio/components/StationList";
import { useRadioStore } from "@/stores/radioStore";
import type { RadioCountry } from "@/types/radio";

/**
 * Media screen: now playing + a radio-browser.info browser.
 * Without a remembered country it opens on the country list; otherwise on that country's stations.
 */
export function RadioScreen() {
  const country = useRadioStore((s) => s.country);
  const setCountry = useRadioStore((s) => s.setCountry);
  const [browsingCountries, setBrowsingCountries] = useState(country === null);

  const selectCountry = (next: RadioCountry) => {
    setCountry(next);
    setBrowsingCountries(false);
  };

  return (
    <div className="flex h-full flex-col gap-6 lg:flex-row -mr-5">
      <NowPlaying />
      <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        {browsingCountries || !country ? (
          <CountryList selectedCode={country?.code} onSelect={selectCountry} />
        ) : (
          <StationList country={country} onBack={() => setBrowsingCountries(true)} />
        )}
      </section>
    </div>
  );
}
