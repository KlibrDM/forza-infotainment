import { DriveModeSelector } from "@/features/gearbox/components/DriveModeSelector";
import { MiniPlayer } from "@/features/radio/MiniPlayer";
import { CarIdentity } from "@/features/vehicle/components/CarIdentity";
import { PanelHeader } from "@/features/vehicle/components/PanelHeader";
import { SpeedCluster } from "@/features/vehicle/components/SpeedCluster";
import { VehicleViews } from "@/features/vehicle/components/VehicleViews";

/**
 * Left column: speed, car identity and the swipeable views (top-down car, g-force meter).
 * The views fill the height left over (and disappear on short screens such as phones).
 * The drive mode selector and the radio mini player are pinned to the bottom, outside the scroll
 * area, so they are always reachable.
 * Detailed statistics (inputs, engine, tyres, motion, session) live in the Live stats screen.
 */
export function VehiclePanel() {
  return (
    <div className="flex h-full flex-col rounded-2xl bg-panel">
      <div className="px-4 pt-3">
        <PanelHeader />
      </div>
      {/* A native scroll container (not ScrollArea, whose table-layout content can't stretch), so the views
          can take whatever height is left. They hide when that's too little; see VehicleViews. Thin, subtle
          scrollbar like ScrollArea's; no sideways scrolling when the big speed readout is wider than a narrow panel. */}
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-x-hidden overflow-y-auto px-4 pt-2 pb-4 [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin]">
        <SpeedCluster />
        <CarIdentity />
        <VehicleViews />
      </div>
      <div className="space-y-1 px-2 pb-2">
        <DriveModeSelector />
        <MiniPlayer />
      </div>
    </div>
  );
}
