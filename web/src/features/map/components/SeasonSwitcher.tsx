import dayjs from "dayjs";
import { Flower2, Leaf, Snowflake, Sun, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { MapSeason } from "@/features/map/hooks/useMapSeason";
import { SEASONS, type Season } from "@/lib/map/season";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/stores/settingsStore";

const SEASON_UI: Record<Season, { label: string; Icon: LucideIcon }> = {
  spring: { label: "Spring", Icon: Flower2 },
  summer: { label: "Summer", Icon: Sun },
  autumn: { label: "Autumn", Icon: Leaf },
  winter: { label: "Winter", Icon: Snowflake },
};

function SeasonButton({
  label,
  tooltip,
  selected,
  current,
  onClick,
  children,
}: {
  label: string;
  tooltip: string;
  /** The user's choice: filled. */
  selected: boolean;
  /** Shown now because of auto mode: tinted. */
  current?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          aria-pressed={selected}
          onClick={onClick}
          className={cn(
            "flex h-11 min-w-11 items-center justify-center rounded-lg px-2 text-muted-foreground transition active:scale-95",
            "hover:bg-muted hover:text-foreground [&_svg]:size-[18px]",
            current && "bg-primary/15 text-primary hover:bg-primary/20 hover:text-primary",
            selected && "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground",
          )}
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{tooltip}</TooltipContent>
    </Tooltip>
  );
}

/** Season buttons (top-left of the map): pin a season's map image, or follow the game's weekly rotation. */
export function SeasonSwitcher({ season }: { season: MapSeason }) {
  const setSetting = useSettingsStore((s) => s.set);
  const auto = season.setting === "auto";
  const next = SEASON_UI[SEASONS[(SEASONS.indexOf(season.rotationSeason) + 1) % SEASONS.length]].label;
  const autoTooltip = `Auto: follows the game. ${SEASON_UI[season.rotationSeason].label} now, ${next} from ${dayjs(season.nextChangeMs).format("ddd D MMM, HH:mm")}`;

  return (
    <div
      role="group"
      aria-label="Map season"
      className="absolute left-3 top-3 z-[1000] flex gap-0.5 rounded-xl bg-background/90 p-0.5 shadow-lg backdrop-blur"
    >
      <SeasonButton label="Auto season" tooltip={autoTooltip} selected={auto} onClick={() => setSetting("mapSeason", "auto")}>
        <span className="text-xs font-semibold uppercase tracking-wide">Auto</span>
      </SeasonButton>
      {SEASONS.map((s) => {
        const { label, Icon } = SEASON_UI[s];
        return (
          <SeasonButton
            key={s}
            label={`${label} map`}
            tooltip={auto && s === season.season ? `${label} (auto)` : label}
            selected={!auto && s === season.setting}
            current={auto && s === season.season}
            onClick={() => setSetting("mapSeason", s)}
          >
            <Icon />
          </SeasonButton>
        );
      })}
    </div>
  );
}
