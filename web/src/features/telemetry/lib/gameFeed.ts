import type { TelemetryLink } from "@/features/telemetry/useTelemetryLink";

/** Whether the game is feeding live driving data, and if not, why. */
export type GameFeed =
  | "live" // packets flowing and the car is on the road
  | "paused" // packets flowing, but the game reports no active session (paused, menus, loading)
  | TelemetryLink; // "offline" | "no-listener" | "waiting": no usable packets at all

/**
 * Combines the data-link health with the game's `isRaceOn` flag. Forza keeps sending packets with `isRaceOn`
 * false while it is paused or in menus (assumed to hold for FH6 as it does for FH4/FH5).
 */
export function resolveGameFeed(link: TelemetryLink, isRaceOn: boolean | undefined): GameFeed {
  if (link !== "live") return link;
  return isRaceOn ? "live" : "paused";
}
