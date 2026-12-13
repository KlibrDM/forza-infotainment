import { useState } from "react";

import { CountryList } from "@/features/radio/components/CountryList";
import { NowPlaying } from "@/features/radio/components/NowPlaying";
import { StationList } from "@/features/radio/components/StationList";
import { useRadioStore } from "@/stores/radioStore";
import type { RadioCountry } from "@/types/radio";

/**
 * Media screen: now playing + a radio-browser.info browser.
 * Without a remembered country it opens on the country list; otherwise on that country's stations.
 * The layout follows the screen's own width (container query), not the window's: from 38rem (608 px) now playing is
 * a column on the left, below that it sits on top. So split view stacks up to a ~1820 px wide window, and the full
 * screen only on the narrowest windows that have one.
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
    <div className="@container h-full">
      <div className="-mr-5 flex h-full flex-col gap-4 @[38rem]:flex-row @[38rem]:gap-6">
        <NowPlaying />
        {/* The list keeps a minimum height: when the screen is too short for it (phones), the screen scrolls
            instead of squeezing the list to nothing. */}
        <section className="flex min-h-64 min-w-0 flex-1 flex-col">
          {browsingCountries || !country ? (
            <CountryList selectedCode={country?.code} onSelect={selectCountry} />
          ) : (
            <StationList country={country} onBack={() => setBrowsingCountries(true)} />
          )}
        </section>
      </div>
    </div>
  );
}
