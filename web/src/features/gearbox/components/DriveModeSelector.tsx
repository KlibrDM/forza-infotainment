import { DRIVE_MODES, DRIVE_MODE_LABEL } from "@/features/gearbox/lib/shiftRules";
import { cn } from "@/lib/utils";
import { useGearboxStore } from "@/stores/gearboxStore";
import { useSettingsStore } from "@/stores/settingsStore";

/**
 * Comfort / Dynamic / Sport: the shift points the auto gearbox uses. Text-only, one active at a time.
 * Hidden while game controls are off, since only the auto gearbox uses it.
 */
export function DriveModeSelector() {
  const driveMode = useGearboxStore((s) => s.driveMode);
  const setDriveMode = useGearboxStore((s) => s.setDriveMode);
  const gameControls = useSettingsStore((s) => s.gameControls);

  if (!gameControls) return null;

  return (
    <div role="radiogroup" aria-label="Drive mode" className="flex items-center justify-between gap-1 px-2">
      {DRIVE_MODES.map((mode) => {
        const active = mode === driveMode;
        return (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setDriveMode(mode)}
            className={cn(
              "h-11 flex-1 rounded-xl text-base transition-colors active:scale-95",
              active ? "font-bold text-foreground" : "font-medium text-muted-foreground",
            )}
          >
            {DRIVE_MODE_LABEL[mode]}
          </button>
        );
      })}
    </div>
  );
}
