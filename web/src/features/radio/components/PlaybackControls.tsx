import { Loader2, Pause, Play, SkipBack, SkipForward } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useRadioStore } from "@/stores/radioStore";

export function PlaybackControls({ size = "md" }: { size?: "md" | "lg" }) {
  const isPlaying = useRadioStore((s) => s.isPlaying);
  const status = useRadioStore((s) => s.status);
  const toggle = useRadioStore((s) => s.toggle);
  const next = useRadioStore((s) => s.next);
  const previous = useRadioStore((s) => s.previous);
  const hasStation = useRadioStore((s) => s.station !== null);
  const canSkip = useRadioStore((s) => s.station !== null && s.playlist.length > 1);

  const big = size === "lg";
  const PlayIcon = isPlaying && status === "loading" ? Loader2 : isPlaying ? Pause : Play;

  return (
    <div className={cn("flex items-center", big ? "gap-4" : "gap-1")}>
      <Button
        variant="ghost"
        size={big ? "icon-lg" : "icon"}
        aria-label="Previous station"
        onClick={previous}
        disabled={!canSkip}
      >
        <SkipBack className={big ? "size-6" : undefined} />
      </Button>
      <Button
        size={big ? "icon-lg" : "icon"}
        aria-label={isPlaying ? "Pause" : "Play"}
        onClick={toggle}
        disabled={!hasStation}
        className={cn("rounded-full", big && "size-14")}
      >
        <PlayIcon className={cn(big ? "size-7" : "size-4", PlayIcon === Loader2 && "animate-spin")} />
      </Button>
      <Button
        variant="ghost"
        size={big ? "icon-lg" : "icon"}
        aria-label="Next station"
        onClick={next}
        disabled={!canSkip}
      >
        <SkipForward className={big ? "size-6" : undefined} />
      </Button>
    </div>
  );
}
