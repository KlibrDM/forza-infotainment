import { useMemo } from "react";

import { ClusterMap } from "@/features/clusters/components/ClusterMap";
import { ClusterStage, StageBox, StageSvg } from "@/features/clusters/components/ClusterStage";
import { RpmDial, SpeedDial } from "@/features/clusters/designs/analogDigital/Dials";
import { BarBackgrounds, BottomText, TopBarText } from "@/features/clusters/designs/analogDigital/InfoBars";
import { layoutFor } from "@/features/clusters/designs/analogDigital/layout";
import { CoolantGauge, FuelGauge } from "@/features/clusters/designs/analogDigital/SideGauges";
import { su } from "@/features/clusters/lib/stage";
import { useElementSize } from "@/hooks/useElementSize";

/**
 * Analog & digital navigation cluster: a big rev counter and speedometer with the live map between them (landscape), or the
 * map above them (portrait). Their discs sit on top of the map, which gives it rounded cut-outs. Small coolant and
 * fuel arcs hug the outer sides of the dials.
 */
export function AnalogDigitalCluster() {
  const [ref, size] = useElementSize<HTMLDivElement>();
  const layout = useMemo(() => layoutFor(size.width, size.height), [size.width, size.height]);

  return (
    <div className="size-full p-2">
      <div ref={ref} className="size-full">
        <ClusterStage width={layout.width} height={layout.height}>
          <StageBox rect={layout.map} className="overflow-hidden" style={{ borderRadius: su(layout.map.radius) }}>
            <ClusterMap className="size-full" />
          </StageBox>
          <StageSvg>
            <BarBackgrounds layout={layout} />
            <CoolantGauge
              spot={layout.rpm}
              radius={layout.sideRadius}
              labelRadius={layout.sideLabelRadius}
              labelSize={layout.sideLabelSize}
              iconRadius={layout.sideIconRadius}
            />
            <FuelGauge
              spot={layout.speed}
              radius={layout.sideRadius}
              labelRadius={layout.sideLabelRadius}
              labelSize={layout.sideLabelSize}
              iconRadius={layout.sideIconRadius}
            />
            <RpmDial spot={layout.rpm} disc={layout.disc} />
            <SpeedDial spot={layout.speed} disc={layout.disc} />
          </StageSvg>
          <TopBarText rect={layout.topText} textSize={layout.textSize} align={layout.topTextAlign} />
          <BottomText rect={layout.bottomText} textSize={layout.bottomTextSize} />
        </ClusterStage>
      </div>
    </div>
  );
}
