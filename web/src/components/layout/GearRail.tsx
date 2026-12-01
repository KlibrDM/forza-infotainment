import { AutoGearboxToggle } from "@/features/gearbox/components/AutoGearboxToggle";
import { GearSelector } from "@/features/gearbox/components/GearSelector";

/** Always-visible gear strip on a dot-matrix background: the auto gearbox toggle on top, the drag selector below. */
export function GearRail() {
  return (
    <nav
      aria-label="Gear selector"
      className="dot-matrix flex w-14 shrink-0 flex-col items-center border-r border-border/60 bg-panel py-2"
    >
      <AutoGearboxToggle />
      {/* The selector fills what's left of the rail, so [D] and [R] fit short screens too. */}
      <div className="mt-6 min-h-0 flex-1">
        <GearSelector />
      </div>
    </nav>
  );
}
