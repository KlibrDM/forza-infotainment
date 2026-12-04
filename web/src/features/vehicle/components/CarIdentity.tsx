import { useShallow } from "zustand/react/shallow";

import { useCarQuery } from "@/hooks/queries";
import { NO_CLASS_COLOR, NO_CLASS_TEXT_COLOR, classColor, classFromPi } from "@/features/vehicle/lib/carClass";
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
            pi: s.packet.carPerformanceIndex,
            drivetrain: s.packet.derived.drivetrain,
            cylinders: s.packet.numCylinders,
          }
        : null,
    ),
  );

  const ordinal = car?.ordinal ?? 0;
  // Name from the host's car database; "Car #N" while loading, offline or for cars the list doesn't know yet.
  const name = useCarQuery(ordinal).data?.name;

  // Paused / no data: Forza sends zeroed packets, which decode to class D and FWD. Show nothing rather than that.
  const known = live && car !== null;
  // Class from the PI (FH6 ranges), as on every badge.
  const cls = known ? classFromPi(car.pi) : undefined;
  const color = cls ? classColor(cls) : NO_CLASS_COLOR;

  return (
    // Hidden on short screens (phones) to leave room for the speed.
    <div className="flex items-center gap-3 short:hidden">
      <div className="flex overflow-hidden rounded-md border-2 text-sm font-bold" style={{ borderColor: color }}>
        <span
          className="min-w-8 px-2 py-0.5 text-center"
          style={{ backgroundColor: color, color: cls ? "#fff" : NO_CLASS_TEXT_COLOR }}
        >
          {cls ?? "-"}
        </span>
        <span className="bg-background px-2 py-0.5 tabular-nums">{(known && car.pi) || "---"}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{ordinal > 0 ? (name ?? `Car #${ordinal}`) : "No car"}</p>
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
