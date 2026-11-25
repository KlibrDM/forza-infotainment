import { StatTile } from "@/features/stats/components/StatTile";
import { formatLapTime } from "@/lib/format";
import { useTelemetryStore } from "@/stores/telemetryStore";

/** Lap / race information (only meaningful during events). */
export function SessionStats() {
  const packet = useTelemetryStore((s) => s.packet);
  const position = packet?.racePosition ?? 0;

  return (
    <div className="grid grid-cols-2 gap-2 @lg:grid-cols-3">
      <StatTile label="Position" value={position > 0 ? `P${position}` : "--"} />
      <StatTile label="Lap" value={packet?.lapNumber !== undefined ? packet.lapNumber + 1 : "--"} />
      <StatTile label="Race time" value={formatLapTime(packet?.currentRaceTime)} />
      <StatTile label="Current" value={formatLapTime(packet?.currentLap)} />
      <StatTile label="Last" value={formatLapTime(packet?.lastLap)} />
      <StatTile label="Best" value={formatLapTime(packet?.bestLap)} />
    </div>
  );
}
