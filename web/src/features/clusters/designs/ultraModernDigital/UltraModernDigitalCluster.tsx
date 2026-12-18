import { useMemo, type CSSProperties } from "react";

import { ClusterMap } from "@/features/clusters/components/ClusterMap";
import { ClusterStage, StageBox, StageSvg } from "@/features/clusters/components/ClusterStage";
import { RpmGauge, SpeedGauge } from "@/features/clusters/designs/ultraModernDigital/Dials";
import { Footer, StationLine } from "@/features/clusters/designs/ultraModernDigital/InfoText";
import { layoutFor } from "@/features/clusters/designs/ultraModernDigital/layout";
import { CoolantArc, FuelArc } from "@/features/clusters/designs/ultraModernDigital/SideGauges";
import { useElementSize } from "@/hooks/useElementSize";

const PRINT: CSSProperties = { fontFamily: "Bahnschrift, 'DIN Alternate', 'Segoe UI', Roboto, sans-serif" };

/**
 * A gradient that fades in over the first `fade` of its length and out over the last, easing in (slowly at first) so
 * the map melts into the black instead of ending in a visible band.
 */
function fadeRamp(direction: string, fade: number): string {
  const f = fade * 100;
  return [
    `linear-gradient(${direction}, transparent`,
    `rgb(0 0 0 / 0.25) ${f * 0.45}%`,
    `black ${f}%`,
    `black ${100 - f}%`,
    `rgb(0 0 0 / 0.25) ${100 - f * 0.45}%`,
    "transparent)",
  ].join(", ");
}

/** Fades every edge of the map out to the black page: two gradients, kept where both are opaque. */
function fadeMask(fadeX: number, fadeY: number): CSSProperties {
  const mask = `${fadeRamp("to right", fadeX)}, ${fadeRamp("to bottom", fadeY)}`;
  return { maskImage: mask, maskComposite: "intersect" };
}

/**
 * Ultra-modern digital cluster, all black: two open dials drawn in light, a speedometer opening right and a rev counter
 * opening left, with the live map fading out between them (above them on an upright screen). Short glowing needles
 * ride the scales' outlines; speed and revs show in digits where the dials open. Fuel and coolant arcs sit outside
 * their lower corners.
 */
export function UltraModernDigitalCluster() {
  const [ref, size] = useElementSize<HTMLDivElement>();
  const layout = useMemo(() => layoutFor(size.width, size.height), [size.width, size.height]);
  const { map } = layout;

  return (
    <div className="size-full bg-black p-2">
      <div ref={ref} className="size-full">
        <ClusterStage width={layout.width} height={layout.height}>
          <StageBox rect={map} style={fadeMask(map.fadeX, map.fadeY)}>
            <ClusterMap className="size-full" />
          </StageBox>
          <StageSvg>
            <g style={PRINT}>
              <FuelArc g={layout.speed} />
              <CoolantArc g={layout.rpm} />
              <SpeedGauge g={layout.speed} />
              <RpmGauge g={layout.rpm} />
              <Footer layout={layout} />
            </g>
          </StageSvg>
          <div style={PRINT}>
            <StationLine rect={layout.station} size={layout.stationSize} />
          </div>
        </ClusterStage>
      </div>
    </div>
  );
}
