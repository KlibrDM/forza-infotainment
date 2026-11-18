import type { RadioStatus } from "@/types/radio";

export const RADIO_STATUS_TEXT: Record<RadioStatus, string> = {
  idle: "Paused",
  loading: "Connecting…",
  playing: "Live",
  error: "Unavailable",
};
