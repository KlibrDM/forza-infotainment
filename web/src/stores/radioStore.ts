import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { RADIO_STATIONS } from "@/config/radioStations";
import type { RadioStation, RadioStatus } from "@/types/radio";

type RadioState = {
  stations: RadioStation[];
  currentId: string;
  /** User intent. The RadioEngine turns this into actual playback. */
  isPlaying: boolean;
  status: RadioStatus;
  volume: number; // 0..1
  muted: boolean;

  play: (stationId?: string) => void;
  pause: () => void;
  toggle: () => void;
  next: () => void;
  previous: () => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  setStatus: (status: RadioStatus) => void;
  /** Playback failed (bad URL, network...). Stops and flags the error. */
  fail: () => void;
};

const step = (stations: RadioStation[], currentId: string, delta: number) => {
  const index = stations.findIndex((s) => s.id === currentId);
  return stations[(index + delta + stations.length) % stations.length].id;
};

export const useRadioStore = create<RadioState>()(
  persist(
    (set, get) => ({
      stations: RADIO_STATIONS,
      currentId: RADIO_STATIONS[0].id,
      isPlaying: false,
      status: "idle",
      volume: 0.7,
      muted: false,

      play: (stationId) =>
        set((s) => ({
          currentId: stationId ?? s.currentId,
          isPlaying: true,
          status: stationId && stationId !== s.currentId ? "loading" : s.status,
        })),
      pause: () => set({ isPlaying: false, status: "idle" }),
      toggle: () => (get().isPlaying ? get().pause() : get().play()),
      next: () => set((s) => ({ currentId: step(s.stations, s.currentId, 1), status: s.isPlaying ? "loading" : "idle" })),
      previous: () =>
        set((s) => ({ currentId: step(s.stations, s.currentId, -1), status: s.isPlaying ? "loading" : "idle" })),
      setVolume: (volume) => set({ volume: Math.min(1, Math.max(0, volume)), muted: false }),
      toggleMute: () => set((s) => ({ muted: !s.muted })),
      setStatus: (status) => set({ status }),
      fail: () => set({ isPlaying: false, status: "error" }),
    }),
    {
      name: "fi.radio",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Never auto-resume playback on reload (browsers block autoplay anyway).
      partialize: (s) => ({ currentId: s.currentId, volume: s.volume, muted: s.muted }),
      merge: (persisted, current) => {
        const p = persisted as Partial<RadioState>;
        const known = current.stations.some((s) => s.id === p.currentId);
        return { ...current, ...p, currentId: known ? p.currentId! : current.currentId };
      },
    },
  ),
);

export const selectCurrentStation = (s: RadioState) =>
  s.stations.find((station) => station.id === s.currentId) ?? s.stations[0];
