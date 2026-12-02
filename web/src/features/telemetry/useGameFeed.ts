import { resolveGameFeed, type GameFeed } from "@/features/telemetry/lib/gameFeed";
import { useTelemetryLink } from "@/features/telemetry/useTelemetryLink";
import { useTelemetryStore } from "@/stores/telemetryStore";

/** Live game state: link health plus whether the game is actually running a session (not paused). */
export function useGameFeed(): GameFeed {
  const link = useTelemetryLink();
  const isRaceOn = useTelemetryStore((s) => s.packet?.isRaceOn);
  return resolveGameFeed(link, isRaceOn);
}
