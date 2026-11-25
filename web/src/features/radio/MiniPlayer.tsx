import { PlaybackControls } from "@/features/radio/components/PlaybackControls";
import { StationArt } from "@/features/radio/components/StationArt";
import { RADIO_STATUS_TEXT } from "@/features/radio/lib/statusText";
import { cn } from "@/lib/utils";
import { selectCurrentStation, useRadioStore } from "@/stores/radioStore";
import { useUiStore } from "@/stores/uiStore";

/** Compact now-playing widget at the bottom of the vehicle panel. Tap the station to open the Media screen. */
export function MiniPlayer() {
  const station = useRadioStore(selectCurrentStation);
  const status = useRadioStore((s) => s.status);
  const isPlaying = useRadioStore((s) => s.isPlaying);
  const toggleScreen = useUiStore((s) => s.toggleScreen);

  return (
    <div className="flex w-full min-w-0 items-center gap-2 rounded-2xl bg-muted/50 py-1.5 pr-1.5 pl-2">
      <button
        type="button"
        onClick={() => toggleScreen("media")}
        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        aria-label="Open radio"
      >
        <StationArt station={station} className="size-10 text-sm" />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{station?.name ?? "Radio"}</span>
          <span
            className={cn(
              "block truncate text-xs text-muted-foreground",
              status === "error" && "text-destructive",
              isPlaying && status === "playing" && "text-success",
            )}
          >
            {!station ? "Choose a station" : status === "idle" ? station.genre : RADIO_STATUS_TEXT[status]}
          </span>
        </span>
      </button>
      <PlaybackControls />
    </div>
  );
}
