import { Disc, Flag, Footprints, Gauge, Move3d } from "lucide-react";

import { EngineStats } from "@/features/stats/components/EngineStats";
import { InputStats } from "@/features/stats/components/InputStats";
import { MotionStats } from "@/features/stats/components/MotionStats";
import { SessionStats } from "@/features/stats/components/SessionStats";
import { StatGroup } from "@/features/stats/components/StatGroup";
import { TyreStats } from "@/features/stats/components/TyreStats";

/**
 * Live statistics from telemetry, grouped by category. Uses container queries so the
 * same screen works full-width over the map and in split view (half the map column).
 */
export function StatsScreen() {
  return (
    <div className="@container">
      <div className="grid grid-cols-1 items-start gap-3 @4xl:grid-cols-2">
        <StatGroup title="Inputs" icon={Footprints}>
          <InputStats />
        </StatGroup>
        <StatGroup title="Engine" icon={Gauge}>
          <EngineStats />
        </StatGroup>
        <StatGroup title="Tyres" icon={Disc}>
          <TyreStats />
        </StatGroup>
        <StatGroup title="Motion" icon={Move3d}>
          <MotionStats />
        </StatGroup>
        <StatGroup title="Session" icon={Flag}>
          <SessionStats />
        </StatGroup>
      </div>
    </div>
  );
}
