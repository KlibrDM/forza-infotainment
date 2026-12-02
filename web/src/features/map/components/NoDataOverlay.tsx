import { SatelliteDish } from "lucide-react";

import type { GameFeed } from "@/features/telemetry/lib/gameFeed";

const HINT: Record<Exclude<GameFeed, "live">, string> = {
  paused: "Looks like the game is paused or in a menu. The map comes back as soon as you're driving again.",
  waiting: "Start a drive in Forza, and check that Data Out is on and pointed at this PC in the game's settings.",
  "no-listener": "The telemetry listener is stopped. Start it in the Forza Infotainment app on your PC.",
  offline: "This screen can't reach the Forza Infotainment app. Check that it's running on your PC.",
};

/**
 * Opaque cover for the map while the game isn't feeding live data. Sits above the map and its controls
 * (z 1000) but below dock screens (z 1100), so menus still open over it.
 */
export function NoDataOverlay({ feed }: { feed: Exclude<GameFeed, "live"> }) {
  return (
    <div
      role="status"
      className="absolute inset-0 z-[1050] flex flex-col items-center justify-center gap-4 bg-muted p-6 text-center"
    >
      <div className="flex size-20 items-center justify-center rounded-3xl bg-background/60">
        <SatelliteDish className="size-10 text-muted-foreground" strokeWidth={1.5} />
      </div>
      <p className="text-xl font-semibold">The game isn't sending data</p>
      <p className="max-w-sm text-sm text-muted-foreground">{HINT[feed]}</p>
    </div>
  );
}
