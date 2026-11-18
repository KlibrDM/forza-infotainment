import { useShallow } from "zustand/react/shallow";

import { classColor } from "@/features/vehicle/lib/carClass";
import { useTelemetryStore } from "@/stores/telemetryStore";

/** Class / PI badge plus drivetrain and engine facts. */
export function CarIdentity() {
  const car = useTelemetryStore(
    useShallow((s) =>
      s.packet
        ? {
            ordinal: s.packet.carOrdinal,
            cls: s.packet.derived.carClass,
            pi: s.packet.carPerformanceIndex,
            drivetrain: s.packet.derived.drivetrain,
            cylinders: s.packet.numCylinders,
          }
        : null,
    ),
  );

  const color = classColor(car?.cls);

  return (
    <div className="flex items-center gap-3">
      <div className="flex overflow-hidden rounded-md border-2 text-sm font-bold" style={{ borderColor: color }}>
        <span className="px-2 py-0.5 text-white" style={{ backgroundColor: color }}>
          {car?.cls ?? "-"}
        </span>
        <span className="bg-background px-2 py-0.5 tabular-nums">{car?.pi || "---"}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{car && car.ordinal > 0 ? `Car #${car.ordinal}` : "No car"}</p>
        <p className="truncate text-xs text-muted-foreground">
          {car ? `${car.drivetrain} · ${car.cylinders > 0 ? `${car.cylinders} cyl` : "EV / unknown"}` : "Waiting for telemetry"}
        </p>
      </div>
    </div>
  );
}
