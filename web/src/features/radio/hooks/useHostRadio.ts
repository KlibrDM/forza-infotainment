import { useEffect, useState } from "react";
import { toast } from "sonner";

import { HostRadioSender, hostRadioCommand, reactToHostRadio } from "@/features/radio/lib/hostRadio";
import { selectCurrentStation, useRadioStore } from "@/stores/radioStore";
import { useTelemetryStore } from "@/stores/telemetryStore";

const hostError = (stationId: string, name: string, description: string) =>
  toast.error(`Can't play ${name} on the host PC`, { id: `radio-error-${stationId}`, description });

/**
 * Settings → Features → Play radio on the host PC: instead of playing here, send the radio store's wanted state to
 * the host app, and follow the host player's reports (loading / playing / error) in the store. Used by `RadioEngine`
 * only. While `enabled` is false it does nothing, except telling the host to stop if this screen had started it.
 */
export function useHostRadio(enabled: boolean) {
  const station = useRadioStore(selectCurrentStation);
  const isPlaying = useRadioStore((s) => s.isPlaying);
  const volume = useRadioStore((s) => s.volume);
  const muted = useRadioStore((s) => s.muted);
  const connected = useTelemetryStore((s) => s.connection === "open");
  /** undefined until the host status arrives (or on hosts older than this feature). */
  const hostCanPlay = useTelemetryStore((s) => s.status?.audio?.hostRadio);
  const [sender] = useState(() => new HostRadioSender((command) => useTelemetryStore.getState().sendToHost(command)));

  useEffect(() => {
    if (!connected) sender.reset();
  }, [connected, sender]);

  // Turning the setting off (or leaving the page) silences the host if this screen was playing there.
  useEffect(() => {
    if (!enabled) return;
    return () => {
      if (sender.askedToPlay) {
        const { volume: v, muted: m } = useRadioStore.getState();
        useTelemetryStore.getState().sendToHost({ type: "radio", url: null, volume: v, muted: m });
      }
      sender.reset();
    };
  }, [enabled, sender]);

  // Wanted state -> host.
  useEffect(() => {
    if (!enabled) return;
    const { setStatus, fail } = useRadioStore.getState();
    if (isPlaying && station) {
      if (station.kind !== "stream") {
        fail();
        hostError(station.id, station.name, "Only direct streams can play on the host PC.");
        return;
      }
      if (hostCanPlay === false) {
        fail();
        hostError(station.id, station.name, "The host app can't play audio: start the desktop app (not --headless).");
        return;
      }
      const report = useTelemetryStore.getState().hostRadio;
      setStatus(report?.url === station.url && report.status === "playing" ? "playing" : "loading");
    }
    // While disconnected nothing is sent; the wanted state goes out on reconnect.
    if (connected) sender.update(hostRadioCommand(station, isPlaying, volume, muted));
  }, [enabled, connected, hostCanPlay, station, isPlaying, volume, muted, sender]);

  // Host reports -> radio store.
  useEffect(() => {
    if (!enabled) return;
    return useTelemetryStore.subscribe((s, prev) => {
      const report = s.hostRadio;
      if (!report || report === prev.hostRadio) return;
      const radio = useRadioStore.getState();
      const reaction = reactToHostRadio(report, {
        stationUrl: radio.station?.url ?? null,
        isPlaying: radio.isPlaying,
        firstReport: prev.hostRadio === null, // the store clears it when the connection drops
      });
      if (reaction === "adopt") radio.play();
      else if (reaction === "error" && radio.station) {
        radio.fail();
        hostError(radio.station.id, radio.station.name, "The stream is unavailable.");
      } else if (reaction) radio.setStatus(reaction);
    });
  }, [enabled]);
}
