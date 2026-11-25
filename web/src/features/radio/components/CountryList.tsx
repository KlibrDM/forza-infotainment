import { Check, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { Input } from "@/components/ui/input";
import { ListState } from "@/features/radio/components/ListState";
import { useRadioCountriesQuery } from "@/hooks/queries";
import { filterCountries } from "@/lib/radio/radioBrowser";
import { cn } from "@/lib/utils";
import type { RadioCountry } from "@/types/radio";

/** Country picker backed by radio-browser.info. */
export function CountryList({
  selectedCode,
  onSelect,
}: {
  selectedCode?: string;
  onSelect: (country: RadioCountry) => void;
}) {
  const [query, setQuery] = useState("");
  const { data, isPending, isError, refetch } = useRadioCountriesQuery();
  const countries = useMemo(() => filterCountries(data ?? [], query), [data, query]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex shrink-0 items-center gap-3 pr-5">
        <h3 className="flex-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Countries</h3>
        <div className="relative w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search countries"
            aria-label="Search countries"
            className="h-11 pl-9"
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-5">
        {isPending ? (
          <ListState loading />
        ) : isError ? (
          <ListState error="Couldn't load countries from radio-browser.info." onRetry={() => void refetch()} />
        ) : countries.length === 0 ? (
          <ListState empty="No matching country." />
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-2">
            {countries.map((country) => {
              const selected = country.code === selectedCode;
              return (
                <button
                  key={country.code}
                  type="button"
                  onClick={() => onSelect(country)}
                  aria-pressed={selected}
                  className={cn(
                    "flex min-h-12 items-center gap-3 rounded-xl border px-3 py-2 text-left transition active:scale-[0.98]",
                    selected ? "border-primary bg-primary/10" : "border-transparent bg-muted/40 hover:bg-muted",
                  )}
                >
                  <span className="w-7 shrink-0 font-mono text-xs text-muted-foreground">{country.code}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{country.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {country.stationCount.toLocaleString()} stations
                    </span>
                  </span>
                  {selected && <Check className="size-4 shrink-0 text-primary" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
