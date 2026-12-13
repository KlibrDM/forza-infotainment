import { speedFromKmh, speedLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";

const REDLINE = 0.9;

/** Big speed readout with an RPM bar (the gear lives in the gear rail). */
export function SpeedCluster() {
  const packet = useTelemetryStore((s) => s.packet);
  const unit = useSettingsStore((s) => s.speedUnit);

  const speed = packet ? Math.round(speedFromKmh(packet.derived.speedKmh, unit)) : null;
  const rpm = packet?.currentEngineRpm ?? 0;
  const ratio = Math.min(1, packet?.derived.rpmRatio ?? 0);
  const redline = ratio >= REDLINE;

  return (
    <div className="flex flex-col items-center pt-2 short:px-3">
      {/* Tighter on short screens (phones), where the panel is narrow too, so three digits fit beside the padding. */}
      <div className="flex w-full items-end justify-center gap-4 short:gap-1">
        {/* Same width as the unit label, so the speed stays centred. The gear is shown in the gear rail. Both sides
            shrink evenly (basis, not a fixed width) when the panel is narrow, so the row never overflows it; the row fills
            the panel and centres them, so a wide panel looks exactly as with fixed widths. */}
        <span aria-hidden className="min-w-0 basis-12 short:basis-10" />
        <span className="min-w-[3ch] text-center text-8xl leading-none short:text-7xl font-light tracking-tight tabular-nums">
          {speed ?? "--"}
        </span>
        <span className="min-w-0 basis-12 pb-2 text-sm whitespace-nowrap short:basis-10 font-medium text-muted-foreground">
          {speedLabel(unit)}
        </span>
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
