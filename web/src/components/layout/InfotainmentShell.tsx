import { Dock } from "@/components/layout/Dock";
import { GearRail } from "@/components/layout/GearRail";
import { MapPanel } from "@/features/map/MapPanel";
import { ScreenHost } from "@/features/screens/ScreenHost";
import { VehiclePanel } from "@/features/vehicle/VehiclePanel";

/**
 * Screen layout (landscape):
 *
 *  ┌────┬──────────────┬───────────────────────────────┐
 *  │ P  │              │                               │
 *  │ R  │   Vehicle    │             Map               │
 *  │ N  │   details    │   (screens open over here)    │
 *  │ D  │              │                               │
 *  │    ├──────────────┴───────────────────────────────┤
 *  │    │                     Dock                     │
 *  └────┴──────────────────────────────────────────────┘
 *
 * Screens are absolutely positioned over the map (or map + details) so the map,
 * the gear rail, the dock and the radio keep running underneath.
 */
export function InfotainmentShell() {
  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background text-foreground">
      <GearRail />
      <div className="flex min-w-0 flex-1 flex-col">
        {/* `isolate`: the map (Leaflet panes up to z-1000) and screens (z-1100) stack inside <main> only, so
            body-portaled popups such as the dock tooltips (z-50) still render above them. */}
        <main
          className="relative isolate flex min-h-0 flex-1 gap-2 p-2 pb-0"
          style={{ "--details-w": "clamp(300px, 31vw, 440px)" } as React.CSSProperties}
        >
          <section aria-label="Vehicle details" className="w-(--details-w) shrink-0 overflow-hidden">
            <VehiclePanel />
          </section>
          <section aria-label="Map" className="relative min-w-0 flex-1 overflow-hidden rounded-2xl">
            <MapPanel />
          </section>
          <ScreenHost />
        </main>
        <Dock />
      </div>
    </div>
  );
}
