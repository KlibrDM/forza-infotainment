import type { ReactNode } from "react";

import { ScrollArea } from "@/components/ui/scroll-area";
import { CarIdentity } from "@/features/vehicle/components/CarIdentity";
import { DriverInputs } from "@/features/vehicle/components/DriverInputs";
import { PanelHeader } from "@/features/vehicle/components/PanelHeader";
import { PerformanceStats } from "@/features/vehicle/components/PerformanceStats";
import { SpeedCluster } from "@/features/vehicle/components/SpeedCluster";
import { TireDiagram } from "@/features/vehicle/components/TireDiagram";
import { TripStats } from "@/features/vehicle/components/TripStats";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">{title}</h2>
      {children}
    </section>
  );
}

/** Left column: live car details from Forza telemetry. */
export function VehiclePanel() {
  return (
    <div className="flex h-full flex-col rounded-2xl bg-panel">
      <div className="px-4 pt-3">
        <PanelHeader />
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-5 px-4 pt-2 pb-4">
          <SpeedCluster />
          <CarIdentity />
          <Section title="Tyres">
            <TireDiagram />
          </Section>
          <Section title="Inputs">
            <DriverInputs />
          </Section>
          <Section title="Performance">
            <PerformanceStats />
          </Section>
          <Section title="Session">
            <TripStats />
          </Section>
        </div>
      </ScrollArea>
    </div>
  );
}
