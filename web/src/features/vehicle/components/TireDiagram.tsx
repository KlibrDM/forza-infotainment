import { tireTempColor } from "@/features/vehicle/lib/carClass";
import { tempFromC, tempLabel } from "@/lib/format";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";
import type { Wheel } from "@/types/telemetry";

const LAYOUT: { wheel: Wheel; label: string; x: number; y: number }[] = [
  { wheel: "FrontLeft", label: "FL", x: 22, y: 34 },
  { wheel: "FrontRight", label: "FR", x: 106, y: 34 },
  { wheel: "RearLeft", label: "RL", x: 22, y: 128 },
  { wheel: "RearRight", label: "RR", x: 106, y: 128 },
];

/** Top-down car with live tyre temperature and suspension load per wheel. */
export function TireDiagram() {
  const packet = useTelemetryStore((s) => s.packet);
  const unit = useSettingsStore((s) => s.tempUnit);
  const temps = packet?.derived.tireTempC;

  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 160 200" className="h-44 shrink-0" aria-hidden>
        {/* body */}
        <rect x="42" y="14" width="76" height="172" rx="30" className="fill-muted stroke-border" strokeWidth="2" />
        <rect x="52" y="54" width="56" height="34" rx="8" className="fill-background/60" />
        <rect x="52" y="124" width="56" height="26" rx="8" className="fill-background/60" />
        {LAYOUT.map(({ wheel, x, y }) => (
          <rect
            key={wheel}
            x={x}
            y={y}
            width="32"
            height="46"
            rx="8"
            fill={tireTempColor(temps?.[wheel])}
            opacity={packet ? 0.9 : 0.25}
          />
        ))}
      </svg>
      <div className="grid flex-1 grid-cols-2 gap-2">
        {LAYOUT.map(({ wheel, label }) => {
          const c = temps?.[wheel];
          const load = packet?.[`normalizedSuspensionTravel${wheel}`] ?? 0;
          return (
            <div key={wheel} className="rounded-lg bg-muted/50 px-2.5 py-1.5">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>{label}</span>
                <span className="size-2 rounded-full" style={{ backgroundColor: tireTempColor(c) }} />
              </div>
              <p className="text-base font-semibold tabular-nums">
                {c !== undefined ? `${Math.round(tempFromC(c, unit))}${tempLabel(unit)}` : "--"}
              </p>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-background/70" title="Suspension travel">
                <div className="h-full bg-primary/70" style={{ width: `${Math.min(1, Math.max(0, load)) * 100}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
