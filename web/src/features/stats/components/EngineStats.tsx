import { StatTile } from "@/features/stats/components/StatTile";
import { formatFixed } from "@/features/stats/lib/units";
import {
  boostDecimals,
  boostFromPsi,
  boostLabel,
  clamp01,
  formatInt,
  nonNegative,
  powerFromKw,
  powerLabel,
  torqueDecimals,
  torqueFromNm,
  torqueLabel,
} from "@/lib/format";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";

/** RPM, power, torque, boost and fuel. */
export function EngineStats() {
  const packet = useTelemetryStore((s) => s.packet);
  const powerUnit = useSettingsStore((s) => s.powerUnit);
  const torqueUnit = useSettingsStore((s) => s.torqueUnit);
  const boostUnit = useSettingsStore((s) => s.boostUnit);
  const d = packet?.derived;
  // Engine braking and vacuum show as 0, as in the game (see nonNegative).
  const kw = nonNegative(d?.powerKw);
  const nm = nonNegative(d?.torqueNm);
  const psi = nonNegative(d?.boostPsi);
  const fuel = clamp01(packet?.fuel);

  return (
    <div className="grid grid-cols-2 gap-2 @lg:grid-cols-3">
      <StatTile label="RPM" value={formatInt(packet?.currentEngineRpm)} />
      <StatTile label="Max RPM" value={formatInt(packet?.engineMaxRpm)} />
      <StatTile label="Idle RPM" value={formatInt(packet?.engineIdleRpm)} />
      <StatTile
        label="Power"
        value={formatInt(kw === undefined ? undefined : powerFromKw(kw, powerUnit))}
        unit={powerLabel(powerUnit)}
      />
      <StatTile
        label="Torque"
        value={formatFixed(nm === undefined ? undefined : torqueFromNm(nm, torqueUnit), torqueDecimals(torqueUnit))}
        unit={torqueLabel(torqueUnit)}
      />
      <StatTile
        label="Boost"
        value={formatFixed(psi === undefined ? undefined : boostFromPsi(psi, boostUnit), boostDecimals(boostUnit))}
        unit={boostLabel(boostUnit)}
      />
      <StatTile label="Fuel" value={packet?.fuel !== undefined ? Math.round(fuel * 100) : "--"} unit="%">
        <div className="mt-1 h-1 overflow-hidden rounded-full bg-background/70">
          <div className={fuel < 0.15 ? "h-full bg-destructive" : "h-full bg-success"} style={{ width: `${fuel * 100}%` }} />
        </div>
      </StatTile>
    </div>
  );
}
