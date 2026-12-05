import { useEffect } from "react";

import { ShiftController, sampleFromPacket } from "@/features/gearbox/lib/shiftController";
import { useGearboxStore } from "@/stores/gearboxStore";
import { useKeybindsStore } from "@/stores/keybindsStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";

/**
 * Headless auto gearbox, mounted at the app root. While enabled (and game controls are on in Settings → Features)
 * it checks every telemetry update
 * against the drive mode's shift rules and asks the host to press the shift key.
 * The host only relays the key press; every decision is made here.
 */
export function AutoGearbox() {
  const autoEnabled = useGearboxStore((s) => s.autoEnabled);
  const gameControls = useSettingsStore((s) => s.gameControls);
  const enabled = autoEnabled && gameControls;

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
