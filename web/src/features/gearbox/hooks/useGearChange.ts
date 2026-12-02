import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { startGearChange, type GearTarget } from "@/features/gearbox/lib/gearChange";
import { useKeybindsStore } from "@/stores/keybindsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";

/**
 * Moves the gearbox into drive or reverse by asking the host to press the shift keys, one press per
 * gear (see `startGearChange`). `pending` is the slot being moved to while the presses run.
 */
export function useGearChange() {
  const [pending, setPending] = useState<GearTarget | null>(null);
  const cancelRef = useRef<(() => void) | null>(null);

  useEffect(() => () => cancelRef.current?.(), []);

  const change = useCallback((target: GearTarget) => {
    cancelRef.current?.();
    setPending(target);
    cancelRef.current = startGearChange(target, {
      getGear: () => useTelemetryStore.getState().packet?.gear,
      press: (direction) => {
        const { binds } = useKeybindsStore.getState();
        return useTelemetryStore.getState().sendToHost({
          type: "keyPress",
          key: direction === "up" ? binds.shiftUp : binds.shiftDown,
        });
      },
      onFinish: (success) => {
        cancelRef.current = null;
        setPending(null);
        if (!success) {
          toast.error(target === "reverse" ? "Couldn't shift into reverse" : "Couldn't shift into drive", {
            id: "gear-change-failed",
            description: "The game didn't change gear. Check that it is focused and uses manual transmission.",
          });
        }
      },
    });
  }, []);

  return { pending, change };
}
