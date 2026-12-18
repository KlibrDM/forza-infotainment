import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { AutoGearboxToggle } from "@/features/gearbox/components/AutoGearboxToggle";
import { PlayPauseButton } from "@/features/radio/components/PlayPauseButton";

/**
 * Top-right controls of every cluster page: auto gearbox on/off (only with Settings → Features → Game controls),
 * radio play/pause, and close (back to the dashboard). They float over the cluster (which gets the whole page), on a
 * dark backing so they stay readable over a map. Clusters never draw their own.
 */
export function ClusterToolbar({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <header className="absolute top-2 right-2 z-10 flex items-center gap-1 rounded-2xl bg-black/60 p-1 backdrop-blur-sm">
      <h1 className="sr-only">{title}</h1>
      <AutoGearboxToggle />
      <PlayPauseButton />
      <Button variant="ghost" size="icon-lg" className="size-11" aria-label={`Close ${title}`} onClick={onClose}>
        <X className="size-6" />
      </Button>
    </header>
  );
}
