import type { ClientMessage } from "@/types/telemetry";

/**
 * Whether a message may go to the host. Key presses act on the game, so they need Settings → Features → Game controls
 * on; everything else (ping) always may.
 */
export function mayReachHost(message: ClientMessage, gameControls: boolean): boolean {
  return message.type !== "keyPress" || gameControls;
}
