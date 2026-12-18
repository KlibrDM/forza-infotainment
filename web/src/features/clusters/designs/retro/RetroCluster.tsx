import { useId, useMemo, type CSSProperties } from "react";

import { ClusterStage, StageSvg } from "@/features/clusters/components/ClusterStage";
import { RpmDial, SpeedDial } from "@/features/clusters/designs/retro/Dials";
import { layoutFor, type RetroLayout } from "@/features/clusters/designs/retro/layout";
import { CoolantGauge, FuelGauge } from "@/features/clusters/designs/retro/SideGauges";
import { useElementSize } from "@/hooks/useElementSize";

/** A DIN-style condensed face where the system has one (Bahnschrift on Windows), else the system sans. */
const PRINT: CSSProperties = {
  fontFamily: "Bahnschrift, 'DIN Alternate', 'Roboto Condensed', 'Arial Narrow', sans-serif",
  fontStretch: "semi-condensed",
};

/** The face: a dark grey rounded panel (the gauges sit in black wells), lighter at the top, with a faint glare. */
function Face({ layout }: { layout: RetroLayout }) {
  const id = useId();
  const fill = `${id}-fill`;
  const glare = `${id}-glare`;
  const { width, height, faceRadius } = layout;
  const inset = faceRadius * 0.08;
  return (
    <g>
      <defs>
        <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#262626" />
          <stop offset="100%" stopColor="#131313" />
        </linearGradient>
        <linearGradient id={glare} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity={0.06} />
          <stop offset="100%" stopColor="#ffffff" stopOpacity={0} />
        </linearGradient>
      </defs>
      <rect
        x={inset}
        y={inset}
        width={width - inset * 2}
        height={height - inset * 2}
        rx={faceRadius}
        fill={`url(#${CSS.escape(fill)})`}
        stroke="#383838"
        strokeWidth={inset}
      />
      <rect x={inset} y={inset} width={width - inset * 2} height={height * 0.35} rx={faceRadius} fill={`url(#${CSS.escape(glare)})`} />
    </g>
  );
}

/**
 * Retro cluster: white-on-black speedometer and rev counter in outlined wells, side by side (stacked on an
 * upright screen), small round coolant and fuel gauges, and LCD windows for the gear and the clock. No map.
 */
export function RetroCluster() {
  const [ref, size] = useElementSize<HTMLDivElement>();
  const layout = useMemo(() => layoutFor(size.width, size.height), [size.width, size.height]);

  return (
    <div className="size-full p-2">
      <div ref={ref} className="size-full">
        <ClusterStage width={layout.width} height={layout.height}>
          <StageSvg>
            <g style={PRINT}>
              <Face layout={layout} />
              <CoolantGauge spot={layout.coolant} />
              <FuelGauge spot={layout.fuel} />
              <SpeedDial spot={layout.speed} />
              <RpmDial spot={layout.rpm} />
            </g>
          </StageSvg>
        </ClusterStage>
      </div>
    </div>
  );
}
