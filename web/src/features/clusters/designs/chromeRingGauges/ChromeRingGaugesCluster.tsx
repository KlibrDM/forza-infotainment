import { useMemo, type CSSProperties } from "react";

import { ClusterStage, StageSvg } from "@/features/clusters/components/ClusterStage";
import { layoutFor } from "@/features/clusters/designs/chromeRingGauges/layout";
import { GearWindow, RpmDial, SpeedDial } from "@/features/clusters/designs/chromeRingGauges/MainDials";
import { FuelDial, OilDial, TempDial } from "@/features/clusters/designs/chromeRingGauges/SmallDials";
import { useElementSize } from "@/hooks/useElementSize";

const PRINT: CSSProperties = { fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif" };

/**
 * Chrome ring gauges cluster, on a dark grey background that fills the page: a rev counter and speedometer in chrome rings, a raised oil pressure dial between them, and
 * fuel and coolant dials tucked behind their outer edges (stacked, with the small dials in a row, on an upright
 * screen). No map.
 */
export function ChromeRingGaugesCluster() {
  const [ref, size] = useElementSize<HTMLDivElement>();
  const layout = useMemo(() => layoutFor(size.width, size.height), [size.width, size.height]);

  return (
    <div className="size-full bg-[#141416] p-2">
      <div ref={ref} className="size-full">
        <ClusterStage width={layout.width} height={layout.height}>
          <StageSvg>
            <g style={PRINT}>
              <FuelDial spot={layout.fuel} />
              <TempDial spot={layout.temp} />
              <RpmDial spot={layout.rpm} />
              <SpeedDial spot={layout.speed} />
              <OilDial spot={layout.oil} />
              <GearWindow rect={layout.display} />
            </g>
          </StageSvg>
        </ClusterStage>
      </div>
    </div>
  );
}
