import { frontWheelAngle } from "@/features/vehicle/lib/steering";
import { useTelemetryStore } from "@/stores/telemetryStore";
import type { Wheel } from "@/types/telemetry";

const WHEEL_W = 18;
const WHEEL_H = 36;

const LAYOUT: { wheel: Wheel; x: number; y: number; front: boolean }[] = [
  { wheel: "FrontLeft", x: 28, y: 39, front: true },
  { wheel: "FrontRight", x: 114, y: 39, front: true },
  { wheel: "RearLeft", x: 28, y: 131, front: false },
  { wheel: "RearRight", x: 114, y: 131, front: false },
];

/**
 * Top-down car illustration. The front wheels turn with the steering input, less the faster the car goes.
 * Tyre temperatures and other per-wheel data live in the Live stats screen.
 *
 * Takes the height its flex parent leaves over and scales evenly to fit it (the SVG's default `meet` keeps the
 * proportions when the width runs out first), with 2rem of breathing room above and below. The spacing is a margin
 * on the SVG, not padding on the wrapper, so it disappears with the car. The wrapper is a size container: the car
 * is hidden when it would be under 120 px tall (184 px of space minus the margins; short screens such as phones)
 * instead of shrinking to a speck or forcing a scroll.
 */
export function CarDiagram() {
  const hasPacket = useTelemetryStore((s) => s.packet !== null);
  const angle = useTelemetryStore((s) => frontWheelAngle(s.packet?.derived.steer, s.packet?.derived.speedKmh));

  return (
    <div className="min-h-0 flex-1 [container-type:size]">
      <svg
        viewBox="0 0 160 200"
        className="my-8 block h-[calc(100%-4rem)] w-full [@container(max-height:184px)]:hidden"
        role="img"
        aria-label="Car"
      >
        {/* body */}
        <rect x="42" y="14" width="76" height="172" rx="30" className="fill-muted stroke-border" strokeWidth="2" />
        <rect x="52" y="54" width="56" height="34" rx="8" className="fill-foreground/10 dark:fill-background/60" />
        <rect x="52" y="124" width="56" height="26" rx="8" className="fill-foreground/10 dark:fill-background/60" />
        {LAYOUT.map(({ wheel, x, y, front }) => {
          const cx = x + WHEEL_W / 2;
          const cy = y + WHEEL_H / 2;
          // An SVG transform attribute, painted with the rest of the car. A CSS transform with a transition here
          // started a new compositor animation on every telemetry frame, giving each wheel its own GPU layer; when a
          // slow device couldn't raster those layers in time, the wheels vanished for a frame. Updates arrive every
          // animation frame anyway, so the wheels still turn smoothly without the transition.
          return (
            <g key={wheel} transform={front ? `rotate(${angle} ${cx} ${cy})` : undefined}>
              <rect
                x={x}
                y={y}
                width={WHEEL_W}
                height={WHEEL_H}
                rx="5"
                className="fill-foreground/80"
                opacity={hasPacket ? 1 : 0.35}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
