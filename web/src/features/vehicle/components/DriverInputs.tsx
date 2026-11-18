import { clamp01 } from "@/lib/format";
import { useTelemetryStore } from "@/stores/telemetryStore";

function InputBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative h-20 w-3 overflow-hidden rounded-full bg-muted">
        <div className="absolute inset-x-0 bottom-0 rounded-full" style={{ height: `${value * 100}%`, backgroundColor: color }} />
      </div>
      <span className="text-[11px] text-muted-foreground">{label}</span>
    </div>
  );
}

/** Throttle / brake / clutch / handbrake bars and a steering indicator. */
export function DriverInputs() {
  const d = useTelemetryStore((s) => s.packet?.derived);
  const steer = Math.max(-1, Math.min(1, d?.steer ?? 0));

  return (
    <div className="flex items-center gap-4">
      <div className="flex gap-3">
        <InputBar label="THR" value={clamp01(d?.throttle)} color="var(--success)" />
        <InputBar label="BRK" value={clamp01(d?.brake)} color="var(--destructive)" />
        <InputBar label="CLU" value={clamp01(d?.clutch)} color="var(--primary)" />
        <InputBar label="HB" value={clamp01(d?.handBrake)} color="var(--warning)" />
      </div>
      <div className="flex flex-1 flex-col items-center gap-2">
        <svg viewBox="-50 -50 100 100" className="size-20" aria-label="Steering">
          <g style={{ transform: `rotate(${steer * 90}deg)`, transition: "transform 60ms linear" }}>
            <circle r="40" className="fill-none stroke-muted-foreground/60" strokeWidth="8" />
            <line x1="-40" y1="0" x2="40" y2="0" className="stroke-muted-foreground/60" strokeWidth="8" />
            <line x1="0" y1="0" x2="0" y2="40" className="stroke-muted-foreground/60" strokeWidth="8" />
            <circle r="5" cy="-40" className="fill-primary" />
          </g>
        </svg>
        <span className="text-[11px] text-muted-foreground tabular-nums">Steer {Math.round(steer * 100)}%</span>
      </div>
    </div>
  );
}
