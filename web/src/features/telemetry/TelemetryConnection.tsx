import { useEffect } from "react";

import { resolveWsUrl } from "@/config/env";
import { mayReachHost } from "@/lib/telemetry/hostMessageGate";
import { publishTelemetryPacket } from "@/lib/telemetry/packetListeners";
import { TelemetryClient } from "@/lib/telemetry/telemetryClient";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";
import type { TelemetryPacket } from "@/types/telemetry";

/**
 * Owns the WebSocket to the Python app and feeds the telemetry store.
 * Packets arrive at up to 60 Hz; they are coalesced to one store update per
 * animation frame so React never renders faster than the display.
 * Headless services that need every packet (the Dragy timer) get them uncoalesced via `onTelemetryPacket`.
 * It also lends the socket to the store (`sendToHost`) for client -> host messages. Key presses are dropped there
 * unless Settings → Features → Game controls is on, so no feature can press keys in the game behind its back; requests
 * to play the radio on the host likewise need Play radio on the host PC.
 */
export function TelemetryConnection() {
  const wsUrlOverride = useSettingsStore((s) => s.wsUrlOverride);

  useEffect(() => {
    const store = useTelemetryStore.getState();
    let pending: { packet: TelemetryPacket; seq: number } | null = null;
    let frame = 0;

    const flush = () => {
      frame = 0;
      if (pending) {
        store.ingestPacket(pending.packet, pending.seq);
        pending = null;
      }
    };

    const client = new TelemetryClient(resolveWsUrl(wsUrlOverride), {
      onStateChange: store.setConnection,
      onMessage: (message) => {
        switch (message.type) {
          case "hello":
          case "status":
            store.setStatus(message.status);
            break;
          case "radio":
            store.setHostRadio({ status: message.status, url: message.url });
            break;
          case "telemetry":
            publishTelemetryPacket(message.data);
            pending = { packet: message.data, seq: message.seq };
            if (!frame) frame = requestAnimationFrame(flush);
            break;
        }
      },
    });
    store.setSender((message) => mayReachHost(message, useSettingsStore.getState()) && client.send(message));
    client.start();

    return () => {
      cancelAnimationFrame(frame);
      store.setSender(null);
      client.stop();
    };
  }, [wsUrlOverride]);

  return null;
}
