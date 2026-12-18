import { Music } from "lucide-react";

import { StageBox } from "@/features/clusters/components/ClusterStage";
import { ACCENT, CAPTION, INK, type DigitalLayout } from "@/features/clusters/designs/ultraModernDigital/layout";
import { useCarBadge, useGear } from "@/features/clusters/hooks/useClusterReadings";
import { su, type StageRect } from "@/features/clusters/lib/stage";
import { useClock } from "@/hooks/useClock";
import { cn } from "@/lib/utils";
import { selectCurrentStation, useRadioStore } from "@/stores/radioStore";

function Clock({ x, y, size }: { x: number; y: number; size: number }) {
  const now = useClock();
  return (
    <text x={x} y={y} fill={INK} fontSize={size} fontWeight={500} textAnchor="middle" style={{ fontVariantNumeric: "tabular-nums" }}>
      {now.format("HH:mm")}
    </text>
  );
}

/** Class and PI in the drive mode's orange, then the gear, large. */
function ClassAndGear({ x, y, size }: { x: number; y: number; size: number }) {
  const { carClass, rating } = useCarBadge();
  const gear = useGear();
  return (
    <text x={x} y={y} textAnchor="middle" style={{ fontVariantNumeric: "tabular-nums" }}>
      <tspan fill={ACCENT} fontSize={size * 0.8} fontWeight={600} letterSpacing={size * 0.04}>
        {carClass ? `${carClass} ${rating}` : "---"}
      </tspan>
      <tspan fill={INK} fontSize={size * 1.25} fontWeight={600} dx={size * 0.7}>
        {gear || "–"}
      </tspan>
    </text>
  );
}

/** The row under the dials: the clock under the speedometer, class and gear under the rev counter. */
export function Footer({ layout }: { layout: DigitalLayout }) {
  const { speed, rpm, footerY, footerSize } = layout;
  return (
    <g>
      <Clock x={speed.cx} y={footerY} size={footerSize} />
      <ClassAndGear x={rpm.cx} y={footerY} size={footerSize} />
    </g>
  );
}

/** The radio station, dimmed while it isn't playing. */
export function StationLine({ rect, size }: { rect: StageRect; size: number }) {
  const station = useRadioStore(selectCurrentStation);
  const playing = useRadioStore((s) => s.isPlaying);
  return (
    <StageBox
      rect={rect}
      className={cn("pointer-events-none flex items-center gap-[0.4em] select-none", !playing && "opacity-60")}
      style={{ fontSize: su(size), color: CAPTION }}
    >
      <Music className="size-[0.9em] shrink-0" aria-hidden />
      <span className="truncate">{station?.name ?? "Radio off"}</span>
    </StageBox>
  );
}
