import type { TelemetryPacket } from "@/types/telemetry";

type PacketListener = (packet: TelemetryPacket) => void;

const listeners = new Set<PacketListener>();

/**
 * Every telemetry packet as it arrives, before the once-per-frame coalescing of `telemetryStore`. For headless
 * services that measure time between samples (the Dragy timer): they need every packet, also while the page is in a
 * background tab, where animation frames (and with them store updates) stop. Never render from this: use the store.
 * Returns an unsubscribe function.
 */
export function onTelemetryPacket(listener: PacketListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Called by `TelemetryConnection` for each packet. */
export function publishTelemetryPacket(packet: TelemetryPacket): void {
  for (const listener of listeners) {
    try {
      listener(packet);
    } catch (err) {
      console.error("Telemetry packet listener failed", err);
    }
  }
}
