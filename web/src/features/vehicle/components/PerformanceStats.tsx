import { StatTile } from "@/features/vehicle/components/StatTile";
import { clamp01, formatDistance, formatInt } from "@/lib/format";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";

/** Power, torque, boost, fuel and odometer. */
export function PerformanceStats() {
  const packet = useTelemetryStore((s) => s.packet);
  const unit = useSettingsStore((s) => s.speedUnit);
  const d = packet?.derived;
  const fuel = clamp01(packet?.fuel);
  const imperial = unit === "mph";

  return (
    <div className="grid grid-cols-3 gap-2">
      <StatTile
        label="Power"
        value={formatInt(imperial ? d?.powerHp : d?.powerKw)}
        unit={imperial ? "hp" : "kW"}
      />
      <StatTile label="Torque" value={formatInt(d?.torqueNm)} unit="Nm" />
      <StatTile label="Boost" value={d?.boostPsi !== undefined ? Math.max(0, d.boostPsi).toFixed(1) : "--"} unit="psi" />
      <StatTile label="Fuel" value={packet?.fuel !== undefined ? Math.round(fuel * 100) : "--"} unit="%" className="col-span-1">
        <div className="mt-1 h-1 overflow-hidden rounded-full bg-background/70">
          <div className={fuel < 0.15 ? "h-full bg-destructive" : "h-full bg-success"} style={{ width: `${fuel * 100}%` }} />
        </div>
      </StatTile>
      <StatTile label="Distance" value={formatDistance(packet?.distanceTraveled, unit)} className="col-span-2" />
    </div>
  );
}
