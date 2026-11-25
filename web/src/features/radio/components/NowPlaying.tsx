import { Badge } from "@/components/ui/badge";
import { PlaybackControls } from "@/features/radio/components/PlaybackControls";
import { StationArt } from "@/features/radio/components/StationArt";
import { VolumeControl } from "@/features/radio/components/VolumeControl";
import { RADIO_STATUS_TEXT } from "@/features/radio/lib/statusText";
import { cn } from "@/lib/utils";
import { selectCurrentStation, useRadioStore } from "@/stores/radioStore";

/** Left column of the Media screen: artwork, status, transport and volume. */
export function NowPlaying() {
  const current = useRadioStore(selectCurrentStation);
  const status = useRadioStore((s) => s.status);

  return (
    <section className="flex shrink-0 flex-col items-center gap-4 rounded-2xl bg-muted/40 p-6 lg:w-72">
      <StationArt station={current} className="size-40 rounded-2xl text-5xl" />
      <div className="w-full text-center">
        <p className="truncate text-xl font-semibold">{current?.name ?? "No station"}</p>
        <p className="truncate text-sm text-muted-foreground">{current?.genre ?? "Pick a country and a station"}</p>
        {current && (
          <Badge
            variant="secondary"
            className={cn("mt-2", status === "playing" && "text-success", status === "error" && "text-destructive")}
          >
            {RADIO_STATUS_TEXT[status]}
          </Badge>
        )}
      </div>
      <PlaybackControls size="lg" />
      <VolumeControl className="w-full" />
    </section>
  );
}
