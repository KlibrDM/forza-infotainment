import { AutoGearboxToggle } from "@/features/gearbox/components/AutoGearboxToggle";
import { cn } from "@/lib/utils";
import { useTelemetryStore } from "@/stores/telemetryStore";

const GEARS = ["P", "R", "N", "D"] as const;
type GearPosition = (typeof GEARS)[number];

function useGearPosition(): { position: GearPosition; detail: string | null } {
  const isRaceOn = useTelemetryStore((s) => s.packet?.isRaceOn ?? false);
  const gear = useTelemetryStore((s) => s.packet?.derived.gear);

  if (!isRaceOn || gear === undefined) return { position: "P", detail: null };
  if (gear === "R") return { position: "R", detail: null };
  if (gear === "N") return { position: "N", detail: null };
  return { position: "D", detail: gear };
}

/** Always-visible gear strip: the auto gearbox toggle on top, the current gear position below. */
export function GearRail() {
  const { position, detail } = useGearPosition();

  return (
    <nav
      aria-label="Gear selector"
      className="flex w-14 shrink-0 flex-col items-center gap-1 border-r border-border/60 bg-panel py-2"
    >
      <AutoGearboxToggle />
      <div className="mt-auto flex flex-col items-center gap-1 rounded-full bg-muted/50 p-1">
        {GEARS.map((g) => {
          const active = g === position;
          return (
            <div
              key={g}
              aria-current={active ? "true" : undefined}
              className={cn(
                "flex size-10 items-center justify-center rounded-full text-base font-semibold transition-colors duration-200",
                active ? "bg-primary text-primary-foreground shadow-md" : "text-muted-foreground",
              )}
            >
              {g}
            </div>
          );
        })}
      </div>
      <div className="mt-2 mb-auto h-5 text-xs font-medium tabular-nums text-muted-foreground">
        {detail ? `D${detail}` : ""}
      </div>
    </nav>
  );
}
