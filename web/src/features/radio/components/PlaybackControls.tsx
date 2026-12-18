import { SkipBack, SkipForward } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PlayPauseButton } from "@/features/radio/components/PlayPauseButton";
import { cn } from "@/lib/utils";
import { useRadioStore } from "@/stores/radioStore";

export function PlaybackControls({ size = "md" }: { size?: "md" | "lg" }) {
  const next = useRadioStore((s) => s.next);
  const previous = useRadioStore((s) => s.previous);
  const canSkip = useRadioStore((s) => s.station !== null && s.playlist.length > 1);

  const big = size === "lg";

  return (
    <div className={cn("flex items-center", big ? "gap-4" : "gap-1")}>
      <Button
        variant="ghost"
        size="icon-lg"
        aria-label="Previous station"
        onClick={previous}
        disabled={!canSkip}
      >
        <SkipBack className={big ? "size-6" : "size-5"} />
      </Button>
      <PlayPauseButton className={big ? "size-14" : "size-11"} iconClassName={big ? "size-7" : "size-6"} />
      <Button
        variant="ghost"
        size="icon-lg"
        aria-label="Next station"
        onClick={next}
        disabled={!canSkip}
      >
        <SkipForward className={big ? "size-6" : "size-5"} />
      </Button>
    </div>
  );
}
