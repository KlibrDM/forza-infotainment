import { AudioLines, ChevronLeft } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { ListState } from "@/features/radio/components/ListState";
import { StationArt } from "@/features/radio/components/StationArt";
import { StationPager } from "@/features/radio/components/StationPager";
import { RADIO_STATIONS_PAGE_SIZE } from "@/config/radioBrowser";
import { useRadioStationsQuery } from "@/hooks/queries";
import { stationPageCount } from "@/lib/radio/radioBrowser";
import { cn } from "@/lib/utils";
import { useRadioStore } from "@/stores/radioStore";
import type { RadioCountry } from "@/types/radio";

/**
 * The selected country's stations, most voted first, a page at a time. The pager stays below the list. A station
 * played from here gets that page as its previous / next list.
 */
export function StationList({ country, onBack }: { country: RadioCountry; onBack: () => void }) {
  const currentId = useRadioStore((s) => s.station?.id);
  const isPlaying = useRadioStore((s) => s.isPlaying);
  const play = useRadioStore((s) => s.play);
  const pause = useRadioStore((s) => s.pause);
  const [page, setPage] = useState(1);
  const { data, isPending, isError, isPlaceholderData, refetch } = useRadioStationsQuery(country.code, page);
  const stations = data?.stations ?? [];
  const pages = stationPageCount(country.stationCount, RADIO_STATIONS_PAGE_SIZE);
  const scrollerRef = useRef<HTMLDivElement>(null);

  const goTo = (next: number) => {
    setPage(next);
    scrollerRef.current?.scrollTo({ top: 0 });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex shrink-0 items-center gap-2 pr-5">
        <Button variant="ghost" size="lg" onClick={onBack} className="-ml-2 h-11">
          <ChevronLeft className="size-5" />
          Countries
        </Button>
        <h3 className="min-w-0 flex-1 truncate text-right text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Top stations · {country.name}
        </h3>
      </div>

      <div ref={scrollerRef} className="min-h-0 flex-1 overflow-y-auto pr-5">
        {isPending ? (
          <ListState loading />
        ) : isError ? (
          <ListState error="Couldn't load stations from radio-browser.info." onRetry={() => void refetch()} />
        ) : stations.length === 0 ? (
          <ListState
            empty={page === 1 ? `No working stations listed for ${country.name}.` : "No more stations on this page."}
          />
        ) : (
          <div
            className={cn(
              "grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3 transition-opacity",
              isPlaceholderData && "opacity-50",
            )}
            aria-busy={isPlaceholderData}
          >
            {stations.map((station) => {
              const active = station.id === currentId;
              return (
                <button
                  key={station.id}
                  type="button"
                  onClick={() => (active && isPlaying ? pause() : play(station, stations))}
                  aria-pressed={active}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border p-3 text-left transition active:scale-[0.98]",
                    active ? "border-primary bg-primary/10" : "border-transparent bg-muted/40 hover:bg-muted",
                  )}
                >
                  <StationArt station={station} className="size-12" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{station.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {station.genre} · {(station.votes ?? 0).toLocaleString()} votes
                    </span>
                  </span>
                  {active && isPlaying && <AudioLines className="size-5 shrink-0 animate-pulse text-primary" />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {(pages > 1 || page > 1) && !isPending && (
        <div className="shrink-0 pr-5">
          <StationPager
            page={page}
            pages={pages}
            isLast={!isPlaceholderData && data?.nextOffset === null}
            onPage={goTo}
          />
        </div>
      )}
    </div>
  );
}
