import { Volume1, Volume2, VolumeX } from "lucide-react";

import { Slider } from "@/components/ui/slider";
import { stepVolume } from "@/features/radio/lib/volume";
import { cn } from "@/lib/utils";
import { useRadioStore } from "@/stores/radioStore";

function VolumeButton({
  label,
  disabled,
  onPress,
  children,
}: {
  label: string;
  disabled: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onPress}
      className={cn(
        "flex size-12 shrink-0 items-center justify-center rounded-xl text-foreground/80 transition-all",
        "hover:bg-muted hover:text-foreground active:scale-95 disabled:opacity-40",
      )}
    >
      {children}
    </button>
  );
}

/** Radio volume in the dock: volume down, a draggable slider and volume up. */
export function DockVolume() {
  const volume = useRadioStore((s) => s.volume);
  const muted = useRadioStore((s) => s.muted);
  const setVolume = useRadioStore((s) => s.setVolume);

  const level = muted ? 0 : volume;
  const percent = Math.round(level * 100);
  const press = (direction: 1 | -1) => setVolume(stepVolume(volume, muted, direction));

  return (
    <div role="group" aria-label="Radio volume" className="flex w-(--dock-volume-w) shrink-0 items-center gap-1">
      <VolumeButton label="Volume down" disabled={level <= 0} onPress={() => press(-1)}>
        {level <= 0 ? <VolumeX className="size-6" strokeWidth={1.75} /> : <Volume1 className="size-6" strokeWidth={1.75} />}
      </VolumeButton>
      {/* Taller than the track so the whole strip is a comfortable touch target. */}
      <Slider
        aria-label="Volume"
        min={0}
        max={100}
        step={1}
        value={[percent]}
        onValueChange={([v]) => setVolume(v / 100)}
        className="h-12 min-w-0 flex-1 [&_[data-slot=slider-thumb]]:size-5 [&_[data-slot=slider-track]]:h-1.5"
      />
      <VolumeButton label="Volume up" disabled={level >= 1} onPress={() => press(1)}>
        <Volume2 className="size-6" strokeWidth={1.75} />
      </VolumeButton>
      <span className="w-9 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{percent}%</span>
    </div>
  );
}
