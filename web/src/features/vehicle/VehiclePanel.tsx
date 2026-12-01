import { ScrollArea } from "@/components/ui/scroll-area";
import { DriveModeSelector } from "@/features/gearbox/components/DriveModeSelector";
import { MiniPlayer } from "@/features/radio/MiniPlayer";
import { CarDiagram } from "@/features/vehicle/components/CarDiagram";
import { CarIdentity } from "@/features/vehicle/components/CarIdentity";
import { PanelHeader } from "@/features/vehicle/components/PanelHeader";
import { SpeedCluster } from "@/features/vehicle/components/SpeedCluster";

/**
 * Left column: speed, car identity and a top-down car whose front wheels follow the steering.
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
      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-6 px-4 pt-2 pb-4">
          <SpeedCluster />
          <CarIdentity />
          <CarDiagram />
        </div>
      </ScrollArea>
      <div className="space-y-1 px-2 pb-2">
        <DriveModeSelector />
        <MiniPlayer />
      </div>
    </div>
  );
}
