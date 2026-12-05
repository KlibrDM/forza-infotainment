import { Car, LineSquiggle, Road, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useCarQuery } from "@/hooks/queries";
import { cn } from "@/lib/utils";
import { useKeybindsStore } from "@/stores/keybindsStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";
import type { CarToggle } from "@/types/cars";

const MODES: Record<CarToggle, { label: string; icon: LucideIcon }> = {
  convertible: { label: "Toggle convertible roof", icon: Car },
  track: { label: "Toggle track mode", icon: Road },
  drift: { label: "Toggle drift mode", icon: LineSquiggle },
};

/**
 * Bottom of the gear rail: presses the game's "Toggle Convertible" key once, which opens or closes the roof or
 * switches track mode or drift mode, depending on the car. Shown only for cars the host's feature list marks with one
 * of these, for the last car seen driving (kept while the game is paused). Lit only while held: the game doesn't
 * report the state. Hidden unless Settings → Features → Game controls is on.
 */
export function CarToggleButton() {
  const ordinal = useTelemetryStore((s) => s.lastCar?.ordinal);
  const toggle = useCarQuery(ordinal).data?.toggle;
  // A type this build doesn't know (newer host) hides the button rather than guessing an icon.
  const mode = toggle ? (MODES[toggle] as (typeof MODES)[CarToggle] | undefined) : undefined;
  const keyRelay = useTelemetryStore((s) => s.status?.input?.keyRelay);
  const gameControls = useSettingsStore((s) => s.gameControls);
  const [held, setHeld] = useState(false);

  if (!mode || !gameControls) return null;

  const press = () => {
    const key = useKeybindsStore.getState().binds.toggleConvertible;
    if (!useTelemetryStore.getState().sendToHost({ type: "keyPress", key })) {
      toast.error("Not connected to the host", { id: "car-toggle-offline" });
    } else if (keyRelay === false) {
      toast.warning("The host can't press keys", {
        id: "car-toggle-no-key-relay",
        description: "Key simulation needs the host app running on Windows.",
      });
    }
  };

  const { label, icon: Icon } = mode;
  return (
    <button
      type="button"
      aria-label={label}
      onClick={press}
      onPointerDown={() => setHeld(true)}
      onPointerUp={() => setHeld(false)}
      onPointerLeave={() => setHeld(false)}
      onPointerCancel={() => setHeld(false)}
      onContextMenu={(e) => e.preventDefault()} // a long press on a phone would open the context menu
      className={cn(
        "flex h-12 w-12 shrink-0 touch-manipulation items-center justify-center rounded-xl transition-colors select-none active:scale-95 short:h-11",
        held ? "bg-primary text-primary-foreground shadow-md" : "bg-muted/50 text-muted-foreground",
      )}
    >
      <Icon aria-hidden className="size-6" />
    </button>
  );
}
