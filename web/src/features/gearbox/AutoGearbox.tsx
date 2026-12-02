import { useEffect } from "react";

import { ShiftController, sampleFromPacket } from "@/features/gearbox/lib/shiftController";
import { useGearboxStore } from "@/stores/gearboxStore";
import { useKeybindsStore } from "@/stores/keybindsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";

/**
 * Headless auto gearbox, mounted at the app root. While enabled it checks every telemetry update
 * against the drive mode's shift rules and asks the host to press the shift key.
 * The host only relays the key press; every decision is made here.
 */
export function AutoGearbox() {
  const enabled = useGearboxStore((s) => s.autoEnabled);

  useEffect(() => {
    if (!enabled) return;
    const controller = new ShiftController();

    return useTelemetryStore.subscribe((state, prev) => {
      if (state.seq === prev.seq || !state.packet || state.connection !== "open") return;
      const sample = sampleFromPacket(state.packet);
      if (!sample) return;

      const now = performance.now();
      const direction = controller.update(sample, useGearboxStore.getState().driveMode, now);
      if (!direction) return;
      const { binds } = useKeybindsStore.getState();
      const key = direction === "up" ? binds.shiftUp : binds.shiftDown;
      if (state.sendToHost({ type: "keyPress", key })) controller.markShifted(sample.gear, direction, now);
    });
  }, [enabled]);

  return null;
}
