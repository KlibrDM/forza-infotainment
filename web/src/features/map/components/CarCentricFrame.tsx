import type { ReactNode } from "react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import type { MapProjection } from "@/features/map/hooks/useMapProjection";
import {
  BOX_PER_HEIGHT,
  CAR_ANCHOR_Y,
  PERSPECTIVE_PER_HEIGHT,
  TILT_DEG,
} from "@/features/map/lib/carView";
import { CarViewContext, type CarViewHandle } from "@/features/map/lib/carViewContext";
import { unwrapAngle } from "@/features/map/lib/heading";
import { useTelemetryStore } from "@/stores/telemetryStore";

type Props = {
  /** Car-centric view: heading-up, car near the bottom, map tilted. */
  active: boolean;
  projection: MapProjection;
  children: ReactNode;
};

/**
 * Wraps the Leaflet map. When active, the (oversized) map is rotated around the car so the car always
 * points up, then tilted in perspective. Leaflet keeps the car at the centre of its container (FollowController),
 * and this wrapper places that centre at `CAR_ANCHOR_Y` of the viewport. The rotation is also given to the car marker as
 * `--map-heading` (with `data-car-view` on the rotor), which its CSS uses to turn by exactly the same angle in the same
 * style update, so the marker always faces up, even when the screen lags (see `.car-marker` in index.css).
 *
 * It also gives the map a `CarViewContext`, so markers that must look as on the north-up map are drawn flat over the
 * tilted map (`CarViewOverlay`), told after each turn of the map where to go.
 */
export function CarCentricFrame({ active, projection, children }: Props) {
  const rotorRef = useRef<HTMLDivElement>(null);
  const angleRef = useRef(0);
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);
  const [height, setHeight] = useState(800);
  const sizeRef = useRef({ width: 0, height: 800 });
  const listeners = useRef(new Set<() => void>());
  const yaw = useTelemetryStore((s) => s.packet?.yaw);

  // Measure before the first paint so the box isn't drawn at the fallback height and then jump.
  useLayoutEffect(() => {
    if (!frame) return;
    const measure = () => {
      sizeRef.current = { width: frame.clientWidth, height: frame.clientHeight || 800 };
      setHeight(sizeRef.current.height);
      for (const listener of listeners.current) listener();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [frame]);

  useEffect(() => {
    const rotor = rotorRef.current;
    if (!rotor) return;
    // Set on the car marker itself, not on the rotor: a custom property is inherited, so setting it on the rotor made
    // the browser restyle everything in the map (every tile, line and marker) on every frame.
    const carMarker = rotor.querySelector<HTMLElement>(".car-marker");
    if (!active) {
      rotor.style.transform = "";
      carMarker?.style.removeProperty("--map-heading");
      return;
    }
    const heading = yaw === undefined ? angleRef.current : projection.heading(yaw);
    angleRef.current = unwrapAngle(angleRef.current, heading);
    rotor.style.transform = `rotateX(${TILT_DEG}deg) rotate(${-angleRef.current}deg)`;
    carMarker?.style.setProperty("--map-heading", `${angleRef.current}deg`);
    // After the map's own effects (children run first), so overlays see this frame's centre and turn.
    for (const listener of listeners.current) listener();
  }, [active, yaw, projection]);

  const handle = useMemo<CarViewHandle>(
    () => ({
      active,
      frame,
      headingDeg: () => angleRef.current,
      size: () => sizeRef.current,
      subscribe: (listener) => {
        listeners.current.add(listener);
        return () => listeners.current.delete(listener);
      },
    }),
    [active, frame],
  );

  const box = Math.round(BOX_PER_HEIGHT * height);

  return (
    <div
      ref={setFrame}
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
        <CarViewContext.Provider value={handle}>{children}</CarViewContext.Provider>
      </div>
    </div>
  );
}
