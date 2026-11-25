import { formatSigned } from "@/features/stats/lib/units";
import { clamp01 } from "@/lib/format";
import { useTelemetryStore } from "@/stores/telemetryStore";

function InputBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-20 shrink-0 text-xs text-muted-foreground">{label}</span>
      <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-muted">
        <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${value * 100}%`, backgroundColor: color }} />
      </div>
      <span className="w-11 shrink-0 text-right text-sm font-semibold tabular-nums">{Math.round(value * 100)}%</span>
    </div>
  );
}

/** Centre-zero bar for steering (-100% left .. +100% right). */
function SteeringBar({ steer }: { steer: number }) {
  const half = Math.abs(steer) * 50;
  return (
    <div className="flex items-center gap-3">
      <span className="w-20 shrink-0 text-xs text-muted-foreground">Steering</span>
      <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-muted">
        <div
          className="absolute inset-y-0 rounded-full bg-primary"
          style={steer >= 0 ? { left: "50%", width: `${half}%` } : { right: "50%", width: `${half}%` }}
        />
        <div className="absolute inset-y-0 left-1/2 border-l-2 border-foreground/40" />
      </div>
      <span className="w-11 shrink-0 text-right text-sm font-semibold tabular-nums">
        {formatSigned(steer * 100, 0)}
      </span>
    </div>
  );
}

/** Throttle / brake / clutch / handbrake and steering input. */
export function InputStats() {
  const d = useTelemetryStore((s) => s.packet?.derived);
  const steer = Math.max(-1, Math.min(1, d?.steer ?? 0));

  return (
    <div className="space-y-2.5">
      <InputBar label="Throttle" value={clamp01(d?.throttle)} color="var(--success)" />
      <InputBar label="Brake" value={clamp01(d?.brake)} color="var(--destructive)" />
      <InputBar label="Clutch" value={clamp01(d?.clutch)} color="var(--primary)" />
      <InputBar label="Handbrake" value={clamp01(d?.handBrake)} color="var(--warning)" />
      <SteeringBar steer={steer} />
    </div>
  );
}
