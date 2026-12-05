import type { ClientMessage } from "@/types/telemetry";

/** The Settings → Features switches that decide what may reach the host. */
export type HostMessageSettings = { gameControls: boolean; radioOnHost: boolean };

/**
 * Whether a message may go to the host. Key presses act on the game, so they need Settings → Features → Game controls
 * on. Asking the host to play the radio needs Play radio on the host PC on; stopping it (`url: null`) always may, so
 * turning the setting off can still silence the host. Everything else (ping) always may.
 */
export function mayReachHost(message: ClientMessage, settings: HostMessageSettings): boolean {
  switch (message.type) {
    case "keyPress":
      return settings.gameControls;
    case "radio":
      return message.url === null || settings.radioOnHost;
    default:
      return true;
  }
}
