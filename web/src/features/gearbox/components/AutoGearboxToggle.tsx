import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { useGearboxStore } from "@/stores/gearboxStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";

/** Top of the gear rail: turns the auto gearbox on or off. Hidden unless Settings → Features → Game controls is on. */
export function AutoGearboxToggle() {
  const enabled = useGearboxStore((s) => s.autoEnabled);
  const setAutoEnabled = useGearboxStore((s) => s.setAutoEnabled);
  const keyRelay = useTelemetryStore((s) => s.status?.input?.keyRelay);
  const gameControls = useSettingsStore((s) => s.gameControls);

  if (!gameControls) return null;

  const toggle = () => {
    const next = !enabled;
    setAutoEnabled(next);
    if (next && keyRelay === false) {
      toast.warning("The host can't press keys", {
        id: "auto-gearbox-no-key-relay",
        description: "Key simulation needs the host app running on Windows.",
      });
    }
  };

  return (
    <button
      type="button"
      aria-pressed={enabled}
      aria-label="Auto gearbox"
      onClick={toggle}
      className={cn(
        "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-[11px] font-bold tracking-wide transition-colors active:scale-95 short:h-11",
        enabled ? "bg-primary text-primary-foreground shadow-md" : "bg-muted/50 text-muted-foreground",
      )}
    >
      AUTO
    </button>
  );
}
