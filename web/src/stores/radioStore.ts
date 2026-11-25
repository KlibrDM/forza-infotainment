import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { RadioCountry, RadioStation, RadioStatus } from "@/types/radio";

type RadioState = {
  /** Country picked in the Media screen (radio-browser.info directory). */
  country: RadioCountry | null;
  /** Selected station. Stored in full so it can play without refetching the directory. */
  station: RadioStation | null;
  /** The list the station was picked from; used by next/previous. */
  playlist: RadioStation[];
  /** User intent. The RadioEngine turns this into actual playback. */
  isPlaying: boolean;
  status: RadioStatus;
  volume: number; // 0..1
  muted: boolean;

  setCountry: (country: RadioCountry | null) => void;
  /** Plays `station` (or resumes the current one). `playlist` replaces the next/previous list. */
  play: (station?: RadioStation, playlist?: RadioStation[]) => void;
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

const step = (s: RadioState, delta: number): Partial<RadioState> => {
  if (!s.station || s.playlist.length === 0) return {};
  const index = s.playlist.findIndex((x) => x.id === s.station!.id);
  const from = index === -1 ? (delta > 0 ? -1 : 0) : index;
  const station = s.playlist[(from + delta + s.playlist.length) % s.playlist.length];
  if (station.id === s.station.id) return {};
  return { station, status: s.isPlaying ? "loading" : "idle" };
};

export const useRadioStore = create<RadioState>()(
  persist(
    (set, get) => ({
      country: null,
      station: null,
      playlist: [],
      isPlaying: false,
      status: "idle",
      volume: 0.7,
      muted: false,

      setCountry: (country) => set({ country }),
      play: (station, playlist) =>
        set((s) => {
          const next = station ?? s.station;
          if (!next) return {};
          return {
            station: next,
            playlist: playlist ?? s.playlist,
            isPlaying: true,
            status: next.id !== s.station?.id ? "loading" : s.status,
          };
        }),
      pause: () => set({ isPlaying: false, status: "idle" }),
      toggle: () => (get().isPlaying ? get().pause() : get().play()),
      next: () => set((s) => step(s, 1)),
      previous: () => set((s) => step(s, -1)),
      setVolume: (volume) => set({ volume: Math.min(1, Math.max(0, volume)), muted: false }),
      toggleMute: () => set((s) => ({ muted: !s.muted })),
      setStatus: (status) => set({ status }),
      fail: () => set({ isPlaying: false, status: "error" }),
    }),
    {
      name: "fi.radio",
      version: 2,
      storage: createJSONStorage(() => localStorage),
      // Never auto-resume playback on reload (browsers block autoplay anyway).
      partialize: (s) => ({
        country: s.country,
        station: s.station,
        playlist: s.playlist,
        volume: s.volume,
        muted: s.muted,
      }),
      migrate: (persisted, version) => {
        const p = (persisted ?? {}) as Partial<RadioState>;
        // v1 stored the id of a bundled placeholder station: keep only the audio settings.
        if (version < 2) {
          return {
            ...(typeof p.volume === "number" ? { volume: p.volume } : {}),
            ...(typeof p.muted === "boolean" ? { muted: p.muted } : {}),
          } as Partial<RadioState>;
        }
        return p;
      },
    },
  ),
);

export const selectCurrentStation = (s: RadioState) => s.station;
