import { speedFromKmh, speedLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";

const REDLINE = 0.9;

/** Big speed readout with gear and an RPM bar. */
export function SpeedCluster() {
  const packet = useTelemetryStore((s) => s.packet);
  const unit = useSettingsStore((s) => s.speedUnit);

  const speed = packet ? Math.round(speedFromKmh(packet.derived.speedKmh, unit)) : null;
  const rpm = packet?.currentEngineRpm ?? 0;
  const ratio = Math.min(1, packet?.derived.rpmRatio ?? 0);
  const gear = packet?.derived.gear ?? "-";
  const redline = ratio >= REDLINE;

  return (
    <div className="flex flex-col items-center pt-2">
      <div className="flex items-end gap-4">
        <span className="w-12 text-right text-3xl font-semibold text-muted-foreground tabular-nums">{gear}</span>
        <span className="min-w-[3ch] text-center text-8xl leading-none font-light tracking-tight tabular-nums">
          {speed ?? "--"}
        </span>
        <span className="w-12 pb-2 text-sm font-medium text-muted-foreground">{speedLabel(unit)}</span>
      </div>

      <div className="mt-4 w-full">
        <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={cn("h-full rounded-full transition-[width] duration-75", redline ? "bg-destructive" : "bg-primary")}
            style={{ width: `${ratio * 100}%` }}
          />
          <div className="absolute inset-y-0 border-l-2 border-destructive/70" style={{ left: `${REDLINE * 100}%` }} />
        </div>
        <div className="mt-1 flex justify-between text-xs text-muted-foreground tabular-nums">
          <span>{Math.round(rpm).toLocaleString()} rpm</span>
          <span>{packet ? `${Math.round(packet.engineMaxRpm).toLocaleString()} max` : ""}</span>
        </div>
      </div>
    </div>
  );
}
