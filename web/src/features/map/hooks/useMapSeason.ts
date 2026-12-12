import { useEffect, useState } from "react";

import { MAP_CONFIG, SEASON_SCHEDULE } from "@/config/map";
import { nextSeasonChange, seasonAt, type Season } from "@/lib/map/season";
import { useSettingsStore, type MapSeasonSetting } from "@/stores/settingsStore";

export type MapSeason = {
  /** The user's choice: "auto" or a pinned season. */
  setting: MapSeasonSetting;
  /** The season shown now (the rotation's season in auto mode); null when the map has no season images. */
  season: Season | null;
  /** The season the rotation is on right now, whatever the setting. */
  rotationSeason: Season;
  /** When the rotation moves to the next season (epoch ms). */
  nextChangeMs: number;
  /** Image to show. */
  imageUrl: string;
};

// Re-check at least this often, so a device that slept or had its clock changed catches up.
const MAX_WAIT_MS = 60_000;

/** The game's current season from `SEASON_SCHEDULE`, updated exactly when it changes. */
function useRotationSeason(): { season: Season; nextChangeMs: number } {
  const [season, setSeason] = useState(() => seasonAt(Date.now(), SEASON_SCHEDULE));
  const [nextChangeMs, setNextChangeMs] = useState(() => nextSeasonChange(Date.now(), SEASON_SCHEDULE));

  useEffect(() => {
    let timer: number;
    const tick = () => {
      const now = Date.now();
      const next = nextSeasonChange(now, SEASON_SCHEDULE);
      // Same values are ignored by React, so this only re-renders when the season changes.
      setSeason(seasonAt(now, SEASON_SCHEDULE));
      setNextChangeMs(next);
      timer = window.setTimeout(tick, Math.min(next - now, MAX_WAIT_MS) + 5);
    };
    tick();
    return () => window.clearTimeout(timer);
  }, []);

  return { season, nextChangeMs };
}

/** Which season's map to show and its image URL. Use once (in `MapPanel`) and pass the result down. */
export function useMapSeason(): MapSeason {
  const setting = useSettingsStore((s) => s.mapSeason);
  const rotation = useRotationSeason();
  const images = MAP_CONFIG.seasonImages;
  const season = images ? (setting === "auto" ? rotation.season : setting) : null;

  return {
    setting,
    season,
    rotationSeason: rotation.season,
    nextChangeMs: rotation.nextChangeMs,
    imageUrl: images && season ? images[season] : MAP_CONFIG.imageUrl,
  };
}
