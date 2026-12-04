import { useCallback } from "react";
import { toast } from "sonner";

import { classFromPi } from "@/features/vehicle/lib/carClass";
import { useRegisterCarMutation } from "@/hooks/queries";
import { useTelemetryStore } from "@/stores/telemetryStore";

/** Registers the car currently being driven (read from live telemetry). */
export function useRegisterCurrentCar() {
  const mutation = useRegisterCarMutation();
  const { mutate } = mutation;

  const register = useCallback(() => {
    const packet = useTelemetryStore.getState().packet;
    if (!packet || packet.carOrdinal <= 0) {
      toast.warning("No car detected", { description: "Get in a car in Forza Horizon 6, then try again." });
      return;
    }
    mutate(
      {
        carOrdinal: packet.carOrdinal,
        // FH6 class from the PI, as on every badge.
        carClass: classFromPi(packet.carPerformanceIndex) ?? packet.derived.carClass,
        performanceIndex: packet.carPerformanceIndex,
        drivetrain: packet.derived.drivetrain,
        numCylinders: packet.numCylinders,
      },
      {
        onSuccess: (car) =>
          toast.success("Car registered", {
            description: `Car #${car.carOrdinal} · ${car.carClass} ${car.performanceIndex} · ${car.drivetrain}`,
          }),
        onError: (error) => toast.error("Registration failed", { description: error.message }),
      },
    );
  }, [mutate]);

  return { register, isPending: mutation.isPending };
}
