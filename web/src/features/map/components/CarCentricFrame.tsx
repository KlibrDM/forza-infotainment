import type { ReactNode } from "react";
import { useEffect, useRef } from "react";

import type { MapProjection } from "@/features/map/hooks/useMapProjection";
import { unwrapAngle } from "@/features/map/lib/heading";
import { useTelemetryStore } from "@/stores/telemetryStore";

/** Car sits this far down the viewport (0 = top, 1 = bottom), leaving more road visible ahead. */
const CAR_ANCHOR_Y = 0.72;
/** The map is rendered this many times larger than the viewport so rotated/tilted corners stay covered. */
const OVERSIZE = 2.5;
const TILT_DEG = 45;
const PERSPECTIVE_PX = 1000;

type Props = {
  /** Car-centric view: heading-up, car near the bottom, map tilted. */
  active: boolean;
  projection: MapProjection;
  children: ReactNode;
};

/**
 * Wraps the Leaflet map. When active, the (oversized) map is rotated around the car so the car always
 * points up, then tilted in perspective. Leaflet keeps the car at the centre of its container (FollowController),
 * and this wrapper places that centre at `CAR_ANCHOR_Y` of the viewport. The car marker is already rotated
 * by its heading, so the counter-rotation leaves it facing up without extra work.
 */
export function CarCentricFrame({ active, projection, children }: Props) {
  const rotorRef = useRef<HTMLDivElement>(null);
  const angleRef = useRef(0);
  const yaw = useTelemetryStore((s) => s.packet?.yaw);

  useEffect(() => {
    const rotor = rotorRef.current;
    if (!rotor) return;
    if (!active) {
      rotor.style.transform = "";
      return;
    }
    const heading = yaw === undefined ? angleRef.current : projection.heading(yaw);
    angleRef.current = unwrapAngle(angleRef.current, heading);
    rotor.style.transform = `rotateX(${TILT_DEG}deg) rotate(${-angleRef.current}deg)`;
  }, [active, yaw, projection]);

  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={active ? { perspective: `${PERSPECTIVE_PX}px`, perspectiveOrigin: `50% ${CAR_ANCHOR_Y * 100}%` } : undefined}
    >
      <div
        ref={rotorRef}
        className="absolute"
        style={
          active
            ? {
                width: `${OVERSIZE * 100}%`,
                height: `${OVERSIZE * 100}%`,
                left: `${((1 - OVERSIZE) / 2) * 100}%`,
                top: `${(CAR_ANCHOR_Y - OVERSIZE / 2) * 100}%`,
                transformOrigin: "50% 50%",
              }
            : { inset: 0 }
        }
      >
        {children}
      </div>
    </div>
  );
}
