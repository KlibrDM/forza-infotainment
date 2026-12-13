import type { ReactNode } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import type { MapProjection } from "@/features/map/hooks/useMapProjection";
import { unwrapAngle } from "@/features/map/lib/heading";
import { useTelemetryStore } from "@/stores/telemetryStore";

/** Car sits this far down the viewport (0 = top, 1 = bottom), leaving more road visible ahead. */
const CAR_ANCHOR_Y = 0.72;
const TILT_DEG = 45;
/** Perspective distance as a multiple of the viewport height. */
const PERSPECTIVE_PER_HEIGHT = 1.25;
/**
 * Side of the square map box, as a multiple of the viewport height. Under a 45° tilt the top of the screen sees
 * roughly 2P (= 2.5 × height) of map ahead of the car, and the box is rotated around the car, so it must reach
 * that far in every direction. 6.5 leaves a margin. A smaller box shows up as a hard square edge inside the map.
 */
const BOX_PER_HEIGHT = 6.5;

type Props = {
  /** Car-centric view: heading-up, car near the bottom, map tilted. */
  active: boolean;
  projection: MapProjection;
  children: ReactNode;
};

/**
 * Wraps the Leaflet map. When active, the (oversized) map is rotated around the car so the car always
 * points up, then tilted in perspective. Leaflet keeps the car at the centre of its container (FollowController),
 * and this wrapper places that centre at `CAR_ANCHOR_Y` of the viewport. The rotation is also published as
 * `--map-heading` (with `data-car-view`), which the car marker's CSS uses to turn by exactly the same angle in the same
 * style update, so the marker always faces up, even when the screen lags (see `.car-marker` in index.css).
 */
export function CarCentricFrame({ active, projection, children }: Props) {
  const rotorRef = useRef<HTMLDivElement>(null);
  const angleRef = useRef(0);
  const outerRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(800);
  const yaw = useTelemetryStore((s) => s.packet?.yaw);

  // Measure before the first paint so the box isn't drawn at the fallback height and then jump.
  useLayoutEffect(() => {
    const outer = outerRef.current;
    if (!outer) return;
    setHeight(outer.clientHeight || 800);
    const observer = new ResizeObserver(() => setHeight(outer.clientHeight || 800));
    observer.observe(outer);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const rotor = rotorRef.current;
    if (!rotor) return;
    if (!active) {
      rotor.style.transform = "";
      rotor.style.removeProperty("--map-heading");
      return;
    }
    const heading = yaw === undefined ? angleRef.current : projection.heading(yaw);
    angleRef.current = unwrapAngle(angleRef.current, heading);
    rotor.style.transform = `rotateX(${TILT_DEG}deg) rotate(${-angleRef.current}deg)`;
    rotor.style.setProperty("--map-heading", `${angleRef.current}deg`);
  }, [active, yaw, projection]);

  const box = Math.round(BOX_PER_HEIGHT * height);

  return (
    <div
      ref={outerRef}
      className="absolute inset-0 overflow-hidden"
      style={active ? { perspective: `${PERSPECTIVE_PER_HEIGHT * height}px`, perspectiveOrigin: `50% ${CAR_ANCHOR_Y * 100}%` } : undefined}
    >
      <div
        ref={rotorRef}
        data-car-view={active ? "" : undefined}
        className="absolute"
        style={
          active
            ? {
                width: `${box}px`,
                height: `${box}px`,
                left: "50%",
                top: `${CAR_ANCHOR_Y * 100}%`,
                marginLeft: `${-box / 2}px`,
                marginTop: `${-box / 2}px`,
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
