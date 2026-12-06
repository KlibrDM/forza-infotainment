import { AutoGearboxToggle } from "@/features/gearbox/components/AutoGearboxToggle";
import { GearSelector } from "@/features/gearbox/components/GearSelector";
import { CarToggleButton } from "@/features/vehicle/components/CarToggleButton";

/**
 * Always-visible gear strip on a dot-matrix background: the auto gearbox toggle on top, the drag selector in the
 * middle and, for cars that have one, the convertible roof / track / drift mode button at the
 * bottom.
 */
export function GearRail() {
  return (
    <nav
      aria-label="Gear selector"
      className="dot-matrix flex w-(--rail-w) shrink-0 flex-col items-center gap-6 border-r border-border/60 bg-panel py-2 short:gap-1.5 short:py-1.5"
    >
      <AutoGearboxToggle />
      {/* The selector fills what's left of the rail, so [D] and [R] fit short screens too. */}
      <div className="min-h-0 flex-1">
        <GearSelector />
      </div>
      <CarToggleButton />
    </nav>
  );
}
