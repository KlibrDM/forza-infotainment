import { Loader2, Pause, Play } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useRadioStore } from "@/stores/radioStore";

/** Plays or pauses the selected station (disabled until one is chosen in the Media screen). Talks only to `radioStore`. */
export function PlayPauseButton({ className, iconClassName }: { className?: string; iconClassName?: string }) {
  const isPlaying = useRadioStore((s) => s.isPlaying);
  const status = useRadioStore((s) => s.status);
  const toggle = useRadioStore((s) => s.toggle);
  const hasStation = useRadioStore((s) => s.station !== null);
  const Icon = isPlaying && status === "loading" ? Loader2 : isPlaying ? Pause : Play;

  return (
    <Button
      size="icon-lg"
      aria-label={isPlaying ? "Pause" : "Play"}
      onClick={toggle}
      disabled={!hasStation}
      className={cn("size-11 rounded-full", className)}
    >
      <Icon className={cn("size-6", iconClassName, Icon === Loader2 && "animate-spin")} />
    </Button>
  );
}
