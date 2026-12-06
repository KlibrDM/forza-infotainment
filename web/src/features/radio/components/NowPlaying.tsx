import { Badge } from "@/components/ui/badge";
import { PlaybackControls } from "@/features/radio/components/PlaybackControls";
import { StationArt } from "@/features/radio/components/StationArt";
import { VolumeControl } from "@/features/radio/components/VolumeControl";
import { RADIO_STATUS_TEXT } from "@/features/radio/lib/statusText";
import { cn } from "@/lib/utils";
import { selectCurrentStation, useRadioStore } from "@/stores/radioStore";

/**
 * Now playing on the Media screen: artwork, status, transport and volume.
 * From `lg` it is the tall left column. Below that it sits above the station browser, so it shrinks to one compact
 * row (and leaves the volume to the dock) to keep room for the lists on short screens.
 */
export function NowPlaying() {
  const current = useRadioStore(selectCurrentStation);
  const status = useRadioStore((s) => s.status);

  return (
    <section className="flex shrink-0 items-center gap-4 rounded-2xl bg-muted/40 p-3 lg:w-72 lg:flex-col lg:p-6 mr-5 lg:mr-0">
      <StationArt station={current} className="size-16 rounded-xl text-2xl lg:size-40 lg:rounded-2xl lg:text-5xl" />
      <div className="min-w-0 flex-1 lg:w-full lg:flex-none lg:text-center">
        <p className="truncate text-base font-semibold lg:text-xl">{current?.name ?? "No station"}</p>
        <p className="truncate text-sm text-muted-foreground">{current?.genre ?? "Pick a country and a station"}</p>
        {current && (
          <Badge
            variant="secondary"
            className={cn("mt-1 lg:mt-2", status === "playing" && "text-success", status === "error" && "text-destructive")}
          >
            {RADIO_STATUS_TEXT[status]}
          </Badge>
        )}
      </div>
      <PlaybackControls size="lg" />
      <VolumeControl className="hidden w-full lg:flex" />
    </section>
  );
}
