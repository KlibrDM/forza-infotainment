import { Clock, Music } from "lucide-react";

import { StageBox } from "@/features/clusters/components/ClusterStage";
import { useCarBadge } from "@/features/clusters/hooks/useClusterReadings";
import { roundedRectPath } from "@/features/clusters/lib/gauge";
import { su, type StageRect } from "@/features/clusters/lib/stage";
import type { AnalogDigitalLayout } from "@/features/clusters/designs/analogDigital/layout";
import { useGameFeed } from "@/features/telemetry/useGameFeed";
import { useClock } from "@/hooks/useClock";
import { cn } from "@/lib/utils";
import { selectCurrentStation, useRadioStore } from "@/stores/radioStore";

const ACCENT = "#2f80ff";

/** Bar backgrounds, drawn in the SVG layer under the dials so the dial discs overlap their ends. */
export function BarBackgrounds({ layout }: { layout: AnalogDigitalLayout }) {
  const { topBar, bottomBar, map } = layout;
  return (
    <g>
      <path
        d={roundedRectPath(topBar.x, topBar.y, topBar.width, topBar.height, { tl: map.radius, tr: map.radius })}
        fill="rgb(6 16 34 / 0.9)"
      />
      <rect x={topBar.x} y={topBar.y + topBar.height - 3} width={topBar.width} height={3} fill={ACCENT} />
      {bottomBar && (
        <path
          d={roundedRectPath(bottomBar.x, bottomBar.y, bottomBar.width, bottomBar.height, { bl: map.radius, br: map.radius })}
          fill="#0b0b0c"
        />
      )}
    </g>
  );
}

function CarBadge({ size }: { size: number }) {
  const { carClass, rating, color } = useCarBadge();
  return (
    <span
      className="flex shrink-0 items-center overflow-hidden rounded-[0.3em] font-bold text-black tabular-nums"
      style={{ fontSize: su(size * 0.85) }}
    >
      <span className="px-[0.35em]" style={{ background: color }}>
        {carClass ?? "–"}
      </span>
      <span className="bg-white px-[0.35em]">{rating ?? "---"}</span>
    </span>
  );
}

function StationName({ centred }: { centred: boolean }) {
  const station = useRadioStore(selectCurrentStation);
  const playing = useRadioStore((s) => s.isPlaying);
  return (
    <span
      className={cn("flex min-w-0 flex-1 items-center gap-[0.35em]", centred && "justify-center", !playing && "text-white/55")}
    >
      <Music className="size-[1em] shrink-0" aria-hidden />
      <span className="truncate">{station?.name ?? "Radio off"}</span>
    </span>
  );
}

function FeedState() {
  const live = useGameFeed() === "live";
  return (
    <span className={cn("flex shrink-0 items-center gap-[0.35em] font-semibold tracking-wide", live ? "text-white" : "text-white/55")}>
      <span className={cn("size-[0.5em] rounded-full", live ? "bg-success" : "bg-white/40")} />
      {live ? "LIVE" : "NO DATA"}
    </span>
  );
}

/**
 * Text on the bar across the top of the map: car class and PI, the radio station, and whether data is coming in.
 * "spread": badge left, station centred, status right. "start": everything from the left (badge, status, station),
 * for a bar whose right end lies under the page's floating toolbar.
 */
export function TopBarText({ rect, textSize, align }: { rect: StageRect; textSize: number; align: "spread" | "start" }) {
  return (
    <StageBox
      rect={rect}
      className="pointer-events-none flex items-center text-white select-none"
      style={{ fontSize: su(textSize), gap: su(textSize * 0.6), paddingBottom: su(3) }}
    >
      <CarBadge size={textSize} />
      {align === "start" && <FeedState />}
      <StationName centred={align === "spread"} />
      {align === "spread" && <FeedState />}
    </StageBox>
  );
}

/** The clock, centred under the map. */
export function BottomText({ rect, textSize }: { rect: StageRect; textSize: number }) {
  const now = useClock();
  return (
    <StageBox
      rect={rect}
      className="pointer-events-none flex items-center justify-center whitespace-nowrap text-white select-none tabular-nums"
      style={{ fontSize: su(textSize) }}
    >
      <span className="flex items-center gap-[0.3em]">
        <Clock className="size-[0.8em] text-white/60" aria-hidden />
        {now.format("HH:mm")}
      </span>
    </StageBox>
  );
}
