import { Volume1, Volume2, VolumeX } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { useRadioStore } from "@/stores/radioStore";

export function VolumeControl({ className }: { className?: string }) {
  const volume = useRadioStore((s) => s.volume);
  const muted = useRadioStore((s) => s.muted);
  const setVolume = useRadioStore((s) => s.setVolume);
  const toggleMute = useRadioStore((s) => s.toggleMute);

  const Icon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <Button variant="ghost" size="icon" aria-label={muted ? "Unmute" : "Mute"} onClick={toggleMute}>
        <Icon />
      </Button>
      <Slider
        aria-label="Volume"
        min={0}
        max={100}
        step={1}
        value={[muted ? 0 : Math.round(volume * 100)]}
        onValueChange={([v]) => setVolume(v / 100)}
        className="w-full"
      />
    </div>
  );
}
