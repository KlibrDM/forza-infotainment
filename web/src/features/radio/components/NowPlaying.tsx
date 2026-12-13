import { Badge } from "@/components/ui/badge";
import { PlaybackControls } from "@/features/radio/components/PlaybackControls";
import { StationArt } from "@/features/radio/components/StationArt";
import { VolumeControl } from "@/features/radio/components/VolumeControl";
import { RADIO_STATUS_TEXT } from "@/features/radio/lib/statusText";
import { cn } from "@/lib/utils";
import { selectCurrentStation, useRadioStore } from "@/stores/radioStore";

/**
 * Now playing on the Media screen: artwork, status, transport and volume.
 * When the Media screen is at least 38rem wide (a container query set up by `RadioScreen`) it is the tall left column.
 * Below that it sits above the station browser, so it shrinks to one compact row (and leaves the volume to the dock)
 * to keep room for the lists, e.g. in split view or on short screens.
 */
export function NowPlaying() {
  const current = useRadioStore(selectCurrentStation);
  const status = useRadioStore((s) => s.status);

  return (
    <section className="flex shrink-0 items-center gap-4 rounded-2xl bg-muted/40 p-3 @[38rem]:w-72 @[38rem]:flex-col @[38rem]:p-6 mr-5 @[38rem]:mr-0">
      <StationArt station={current} className="size-16 rounded-xl text-2xl @[38rem]:size-40 @[38rem]:rounded-2xl @[38rem]:text-5xl" />
      <div className="min-w-0 flex-1 @[38rem]:w-full @[38rem]:flex-none @[38rem]:text-center">
        <p className="truncate text-base font-semibold @[38rem]:text-xl">{current?.name ?? "No station"}</p>
        <p className="truncate text-sm text-muted-foreground">{current?.genre ?? "Pick a country and a station"}</p>
        {current && (
          <Badge
            variant="secondary"
            className={cn("mt-1 @[38rem]:mt-2", status === "playing" && "text-success", status === "error" && "text-destructive")}
          >
            {RADIO_STATUS_TEXT[status]}
          </Badge>
        )}
      </div>
      <PlaybackControls size="lg" />
      <VolumeControl className="hidden w-full @[38rem]:flex" />
    </section>
  );
}
