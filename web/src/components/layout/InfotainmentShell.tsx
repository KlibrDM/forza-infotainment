import { Dock } from "@/components/layout/Dock";
import { GearRail } from "@/components/layout/GearRail";
import { ExpandedMap } from "@/features/map/ExpandedMap";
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
 * the gear rail, the dock and the radio keep running underneath. The expanded map (GPS destinations) covers the
 * details, the map and any screen, again leaving the gear rail and dock usable.
 */
export function InfotainmentShell() {
  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background text-foreground">
      <GearRail />
      <div className="flex min-w-0 flex-1 flex-col">
        {/* `isolate`: the map (Leaflet panes up to z-1000) and screens (z-1100) stack inside <main> only, so
            body-portaled popups such as the dock tooltips (z-50) still render above them.
            Details width: 31% of the window, but no more than a third of <main>'s content width minus the two gaps
            (1rem), so in split view on smaller screens details, map and screen are equal thirds; always between 300
            and 440 px. Split view needs 1024 px, where a third is over 300 px; narrower screens (no split) keep 300 px,
            since the panel's content gets cramped below that. `cqw` (main is an inline-size container) gives the same
            length wherever --details-w is used: in the flow (the section) and in the absolutely placed screen, where a
            % would measure the padding box. */}
        <main
          className="relative isolate flex min-h-0 flex-1 gap-2 p-2 pb-0 [container-type:inline-size]"
          style={{ "--details-w": "clamp(300px, min(31vw, (100cqw - 1rem) / 3), 440px)" } as React.CSSProperties}
        >
          <section aria-label="Vehicle details" className="w-(--details-w) shrink-0 overflow-hidden rounded-2xl shadow-lg">
            <VehiclePanel />
          </section>
          <section aria-label="Map" className="relative min-w-0 flex-1 overflow-hidden rounded-2xl shadow-lg">
            <MapPanel />
          </section>
          {/* Over the details, the map and any screen (z 1200); absolutely placed, so ScreenHost stays the last
              child in the flow for split view. */}
          <ExpandedMap />
          <ScreenHost />
        </main>
        <Dock />
      </div>
    </div>
  );
}
