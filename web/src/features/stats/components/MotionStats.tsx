import { StatTile } from "@/features/stats/components/StatTile";
import { formatFixed, formatSigned, radToDeg, toG } from "@/features/stats/lib/units";
import { formatDistance, speedFromKmh, speedLabel } from "@/lib/format";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";

/**
 * Speed, g-forces and body attitude. Forza's acceleration is in the car's local frame
 * (X right, Y up, Z forward), so X is lateral and Z is longitudinal g.
 */
export function MotionStats() {
  const packet = useTelemetryStore((s) => s.packet);
  const unit = useSettingsStore((s) => s.speedUnit);
  const imperial = unit === "mph";
  const altitude = packet?.positionY;

  return (
    <div className="grid grid-cols-2 gap-2 @lg:grid-cols-3">
      <StatTile
        label="Speed"
        value={packet ? Math.round(speedFromKmh(packet.derived.speedKmh, unit)) : "--"}
        unit={speedLabel(unit)}
      />
      <StatTile label="Lateral" value={formatSigned(toG(packet?.accelerationX), 2)} unit="g" />
      <StatTile label="Longitudinal" value={formatSigned(toG(packet?.accelerationZ), 2)} unit="g" />
      <StatTile label="Vertical" value={formatSigned(toG(packet?.accelerationY), 2)} unit="g" />
      <StatTile label="Pitch" value={formatSigned(radToDeg(packet?.pitch), 1)} unit="°" />
      <StatTile label="Roll" value={formatSigned(radToDeg(packet?.roll), 1)} unit="°" />
      <StatTile
        label="Altitude"
        value={formatFixed(altitude !== undefined && imperial ? altitude * 3.28084 : altitude, 0)}
        unit={imperial ? "ft" : "m"}
      />
      <StatTile label="Distance" value={formatDistance(packet?.distanceTraveled, unit)} className="col-span-2 @lg:col-span-1" />
    </div>
  );
}
