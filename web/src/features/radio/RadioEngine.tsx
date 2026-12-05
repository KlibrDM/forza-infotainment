import { useEffect, useRef } from "react";
import { toast } from "sonner";

import { useHostRadio } from "@/features/radio/hooks/useHostRadio";
import { selectCurrentStation, useRadioStore } from "@/stores/radioStore";
import { useSettingsStore } from "@/stores/settingsStore";

/**
 * Headless audio player, mounted once at the app root (outside every screen),
 * so opening/closing menus never interrupts playback. UI components only talk
 * to the radio store.
 *
 * With Settings → Features → Play radio on the host PC on, nothing plays here: `useHostRadio` has the host app play
 * the station instead, and the controls (play/pause, station, volume) keep working through the same store.
 */
export function RadioEngine() {
  const station = useRadioStore(selectCurrentStation);
  const storeIsPlaying = useRadioStore((s) => s.isPlaying);
  const volume = useRadioStore((s) => s.volume);
  const muted = useRadioStore((s) => s.muted);
  const radioOnHost = useSettingsStore((s) => s.radioOnHost);
  const audioRef = useRef<HTMLAudioElement>(null);
  /** Whether this device should be making sound. */
  const isPlaying = storeIsPlaying && !radioOnHost;
  const playingRef = useRef(isPlaying);

  useHostRadio(radioOnHost);

  useEffect(() => {
    playingRef.current = isPlaying;
  }, [isPlaying]);

  // Stream stations: drive the <audio> element from store intent.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const { setStatus, fail } = useRadioStore.getState();

    if (!isPlaying || !station || station.kind !== "stream") {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      return;
    }

    setStatus("loading");
    audio.src = station.url;
    audio.play().catch((error: DOMException) => {
      if (error.name === "AbortError") return; // superseded by a newer play/pause
      fail();
      toast.error(`Can't play ${station.name}`, {
        id: `radio-error-${station.id}`, // the <audio> error event may report the same failure
        description: error.name === "NotAllowedError" ? "Tap play again to allow audio." : "The stream is unavailable.",
      });
    });
  }, [isPlaying, station]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
    audio.muted = muted;
  }, [volume, muted]);

  // Lock-screen / hardware media keys.
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const { play, pause, next, previous } = useRadioStore.getState();
    navigator.mediaSession.metadata = station
      ? new MediaMetadata({
          title: station.name,
          artist: station.genre,
          album: "Radio",
          artwork: station.favicon ? [{ src: station.favicon }] : [],
        })
      : null;
    navigator.mediaSession.setActionHandler("play", () => play());
    navigator.mediaSession.setActionHandler("pause", pause);
    navigator.mediaSession.setActionHandler("nexttrack", next);
    navigator.mediaSession.setActionHandler("previoustrack", previous);
    navigator.mediaSession.playbackState = storeIsPlaying ? "playing" : "paused";
  }, [station, storeIsPlaying]);

  const embedActive = isPlaying && station?.kind === "embed";

  return (
    <>
      <audio
        ref={audioRef}
        preload="none"
        onPlaying={() => useRadioStore.getState().setStatus("playing")}
        onWaiting={() => playingRef.current && useRadioStore.getState().setStatus("loading")}
        onError={() => {
          if (!playingRef.current || !station) return; // errors from clearing the src
          useRadioStore.getState().fail();
          toast.error(`Can't play ${station.name}`, {
            id: `radio-error-${station.id}`,
            description: "The stream is unavailable.",
          });
        }}
      />
      {embedActive && station && (
        // Embedded players keep playing as long as this iframe stays mounted.
        // It is kept off-screen; volume is controlled by the embed itself.
        <iframe
          key={station.id}
          src={station.url}
          title={`${station.name} player`}
          allow="autoplay; encrypted-media"
          className="pointer-events-none fixed -top-[200px] -left-[400px] h-[150px] w-[300px] opacity-0"
          onLoad={() => useRadioStore.getState().setStatus("playing")}
          onError={() => useRadioStore.getState().fail()}
        />
      )}
    </>
  );
}
