import { useShallow } from "zustand/react/shallow";

import { NO_CLASS_COLOR, NO_CLASS_TEXT_COLOR, classColor } from "@/features/vehicle/lib/carClass";
import { useGameFeed } from "@/features/telemetry/useGameFeed";
import { useTelemetryStore } from "@/stores/telemetryStore";

/** Class / PI badge plus drivetrain and engine facts. */
export function CarIdentity() {
  const live = useGameFeed() === "live";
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

  // Paused / no data: Forza sends zeroed packets, which decode to class D and FWD. Show nothing rather than that.
  const known = live && car !== null;
  const color = known ? classColor(car.cls) : NO_CLASS_COLOR;

  return (
    // Hidden on short screens (phones) to leave room for the speed.
    <div className="flex items-center gap-3 short:hidden">
      <div className="flex overflow-hidden rounded-md border-2 text-sm font-bold" style={{ borderColor: color }}>
        <span
          className="min-w-8 px-2 py-0.5 text-center"
          style={{ backgroundColor: color, color: known ? "#fff" : NO_CLASS_TEXT_COLOR }}
        >
          {known ? car.cls : "-"}
        </span>
        <span className="bg-background px-2 py-0.5 tabular-nums">{(known && car.pi) || "---"}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{car && car.ordinal > 0 ? `Car #${car.ordinal}` : "No car"}</p>
        <p className="truncate text-xs text-muted-foreground">
          {known
            ? `${car.drivetrain} · ${car.cylinders > 0 ? `${car.cylinders} cyl` : "EV / unknown"}`
            : car
              ? "Waiting for the game"
              : "Waiting for telemetry"}
        </p>
      </div>
    </div>
  );
}
