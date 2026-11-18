import type { RadioStation } from "@/types/radio";

/**
 * Radio stations shown in the Media screen.
 *
 * PLACEHOLDERS - replace `url` with real stream or embed URLs:
 *  - kind "stream": a direct audio URL, e.g. https://host/stream.mp3
 *  - kind "embed":  an embeddable player URL (rendered in a hidden iframe)
 */
export const RADIO_STATIONS: RadioStation[] = [
  {
    id: "horizon-pulse",
    name: "Horizon Pulse",
    genre: "Pop & Dance",
    kind: "stream",
    url: "https://example.com/radio/horizon-pulse.mp3",
    colors: ["#ff4d8d", "#7b2ff7"],
  },
  {
    id: "horizon-bass-arena",
    name: "Bass Arena",
    genre: "Drum & Bass",
    kind: "stream",
    url: "https://example.com/radio/bass-arena.mp3",
    colors: ["#00e0ff", "#0047ff"],
  },
  {
    id: "horizon-rocks",
    name: "Horizon Rocks",
    genre: "Rock",
    kind: "stream",
    url: "https://example.com/radio/horizon-rocks.mp3",
    colors: ["#ff6a00", "#ee0979"],
  },
  {
    id: "horizon-block-party",
    name: "Block Party",
    genre: "Hip-Hop",
    kind: "stream",
    url: "https://example.com/radio/block-party.mp3",
    colors: ["#f9d423", "#ff4e50"],
  },
  {
    id: "horizon-wave",
    name: "Horizon Wave",
    genre: "Electronic",
    kind: "stream",
    url: "https://example.com/radio/horizon-wave.mp3",
    colors: ["#43e97b", "#038f7a"],
  },
  {
    id: "horizon-classic",
    name: "Timeless",
    genre: "Classical",
    kind: "embed",
    url: "https://example.com/radio/embed/timeless",
    colors: ["#c9d6ff", "#6a75d6"],
  },
];
