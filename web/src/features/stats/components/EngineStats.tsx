import { StatTile } from "@/features/stats/components/StatTile";
import { formatFixed } from "@/features/stats/lib/units";
import { clamp01, formatInt, nonNegative } from "@/lib/format";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";

/** RPM, power, torque, boost and fuel. */
export function EngineStats() {
  const packet = useTelemetryStore((s) => s.packet);
  const imperial = useSettingsStore((s) => s.speedUnit === "mph");
  const d = packet?.derived;
  const fuel = clamp01(packet?.fuel);

  return (
    <div className="grid grid-cols-2 gap-2 @lg:grid-cols-3">
      <StatTile label="RPM" value={formatInt(packet?.currentEngineRpm)} />
      <StatTile label="Max RPM" value={formatInt(packet?.engineMaxRpm)} />
      <StatTile label="Idle RPM" value={formatInt(packet?.engineIdleRpm)} />
      {/* Engine braking and vacuum show as 0, as in the game (see nonNegative). */}
      <StatTile
        label="Power"
        value={formatInt(nonNegative(imperial ? d?.powerHp : d?.powerKw))}
        unit={imperial ? "hp" : "kW"}
      />
      <StatTile label="Torque" value={formatInt(nonNegative(d?.torqueNm))} unit="Nm" />
      <StatTile label="Boost" value={formatFixed(nonNegative(d?.boostPsi), 1)} unit="psi" />
      <StatTile label="Fuel" value={packet?.fuel !== undefined ? Math.round(fuel * 100) : "--"} unit="%">
        <div className="mt-1 h-1 overflow-hidden rounded-full bg-background/70">
          <div className={fuel < 0.15 ? "h-full bg-destructive" : "h-full bg-success"} style={{ width: `${fuel * 100}%` }} />
        </div>
      </StatTile>
    </div>
  );
}
