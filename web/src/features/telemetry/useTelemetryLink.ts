import { useEffect, useState } from "react";

import { STALE_AFTER_MS, useTelemetryStore } from "@/stores/telemetryStore";

export type TelemetryLink =
  | "offline" // WebSocket to the Python app is down
  | "no-listener" // connected, but the UDP listener is stopped
  | "waiting" // listener running, no recent packets from the game
  | "live"; // packets are flowing

/** Overall data-link health, re-evaluated every 500 ms so staleness is detected. */
export function useTelemetryLink(): TelemetryLink {
  const connection = useTelemetryStore((s) => s.connection);
  const udpRunning = useTelemetryStore((s) => s.status?.udp.running ?? true);
  const lastPacketAt = useTelemetryStore((s) => s.lastPacketAt);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, []);

  if (connection !== "open") return "offline";
  if (!udpRunning) return "no-listener";
  if (lastPacketAt === null || now - lastPacketAt > STALE_AFTER_MS) return "waiting";
  return "live";
}

export const LINK_LABEL: Record<TelemetryLink, string> = {
  offline: "Host offline",
  "no-listener": "Listener stopped",
  waiting: "Waiting for game",
  live: "Live",
};
