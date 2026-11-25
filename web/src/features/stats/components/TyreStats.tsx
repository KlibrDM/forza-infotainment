import { tireTempColor } from "@/features/stats/lib/tireTemp";
import { formatFixed } from "@/features/stats/lib/units";
import { clamp01, tempFromC, tempLabel } from "@/lib/format";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";
import type { Wheel } from "@/types/telemetry";

const WHEEL_LABELS: { wheel: Wheel; label: string }[] = [
  { wheel: "FrontLeft", label: "Front left" },
  { wheel: "FrontRight", label: "Front right" },
  { wheel: "RearLeft", label: "Rear left" },
  { wheel: "RearRight", label: "Rear right" },
];

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  );
}

/** Per-wheel tyre temperature, slip and suspension travel. */
export function TyreStats() {
  const packet = useTelemetryStore((s) => s.packet);
  const unit = useSettingsStore((s) => s.tempUnit);
  const temps = packet?.derived.tireTempC;

  return (
    <div className="grid grid-cols-2 gap-2">
      {WHEEL_LABELS.map(({ wheel, label }) => {
        const c = temps?.[wheel];
        const color = tireTempColor(c);
        const travel = clamp01(packet?.[`normalizedSuspensionTravel${wheel}`]);
        return (
          <div key={wheel} className="space-y-1.5 rounded-xl bg-muted/50 px-3 py-2">
            <div className="flex items-center justify-between text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
              <span>{label}</span>
              <span className="size-2.5 rounded-full" style={{ backgroundColor: color }} />
            </div>
            <p className="text-xl font-semibold tabular-nums" style={{ color: c !== undefined ? color : undefined }}>
              {c !== undefined ? `${Math.round(tempFromC(c, unit))}${tempLabel(unit)}` : "--"}
            </p>
            <Row label="Slip ratio" value={formatFixed(packet?.[`tireSlipRatio${wheel}`], 2)} />
            <Row label="Slip angle" value={formatFixed(packet?.[`tireSlipAngle${wheel}`], 2)} />
            <Row label="Combined slip" value={formatFixed(packet?.[`tireCombinedSlip${wheel}`], 2)} />
            <div>
              <Row label="Suspension" value={packet ? `${Math.round(travel * 100)}%` : "--"} />
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-background/70">
                <div className="h-full bg-primary/70" style={{ width: `${travel * 100}%` }} />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
