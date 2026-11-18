import { AudioLines } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { PlaybackControls } from "@/features/radio/components/PlaybackControls";
import { StationArt } from "@/features/radio/components/StationArt";
import { VolumeControl } from "@/features/radio/components/VolumeControl";
import { RADIO_STATUS_TEXT } from "@/features/radio/lib/statusText";
import { cn } from "@/lib/utils";
import { selectCurrentStation, useRadioStore } from "@/stores/radioStore";

/** Media screen: now playing + station selector. */
export function RadioScreen() {
  const stations = useRadioStore((s) => s.stations);
  const current = useRadioStore(selectCurrentStation);
  const isPlaying = useRadioStore((s) => s.isPlaying);
  const status = useRadioStore((s) => s.status);
  const play = useRadioStore((s) => s.play);
  const pause = useRadioStore((s) => s.pause);

  return (
    <div className="flex h-full flex-col gap-6 lg:flex-row">
      <section className="flex shrink-0 flex-col items-center gap-4 rounded-2xl bg-muted/40 p-6 lg:w-72">
        <StationArt station={current} className="size-40 rounded-2xl text-5xl" />
        <div className="text-center">
          <p className="text-xl font-semibold">{current.name}</p>
          <p className="text-sm text-muted-foreground">{current.genre}</p>
          <Badge
            variant="secondary"
            className={cn("mt-2", status === "playing" && "text-success", status === "error" && "text-destructive")}
          >
            {RADIO_STATUS_TEXT[status]}
          </Badge>
        </div>
        <PlaybackControls size="lg" />
        <VolumeControl className="w-full" />
      </section>

      <section className="min-w-0 flex-1">
        <h3 className="mb-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Stations</h3>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">
          {stations.map((station) => {
            const active = station.id === current.id;
            return (
              <button
                key={station.id}
                type="button"
                onClick={() => (active && isPlaying ? pause() : play(station.id))}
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
                    {station.genre} · {station.kind}
                  </span>
                </span>
                {active && isPlaying && <AudioLines className="size-5 shrink-0 animate-pulse text-primary" />}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
