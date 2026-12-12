/** The seasons, in the order the game cycles through them (winter is followed by spring again). */
export const SEASONS = ["spring", "summer", "autumn", "winter"] as const;
export type Season = (typeof SEASONS)[number];

export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * A repeating season schedule: `anchorSeason` started at `anchorMs` and every `periodMs` the next season begins.
 * All maths is on epoch milliseconds (UTC), so years, leap days and daylight saving don't matter.
 */
export type SeasonSchedule = {
  /** A moment a season started, in epoch ms (e.g. `Date.UTC(...)`). */
  anchorMs: number;
  /** The season that started at `anchorMs`. */
  anchorSeason: Season;
  /** How long each season lasts. */
  periodMs: number;
};

/** How many whole periods `timeMs` is after the anchor (negative before it). */
function periodsSinceAnchor(timeMs: number, schedule: SeasonSchedule): number {
  return Math.floor((timeMs - schedule.anchorMs) / schedule.periodMs);
}

/** The season showing at `timeMs`. A season starts exactly at its change time. */
export function seasonAt(timeMs: number, schedule: SeasonSchedule): Season {
  const index = SEASONS.indexOf(schedule.anchorSeason) + periodsSinceAnchor(timeMs, schedule);
  // `%` keeps the sign in JS, so wrap negative indices (times before the anchor) back into 0..3.
  return SEASONS[((index % SEASONS.length) + SEASONS.length) % SEASONS.length];
}

/** When the season showing at `timeMs` ends and the next one starts, in epoch ms. */
export function nextSeasonChange(timeMs: number, schedule: SeasonSchedule): number {
  return schedule.anchorMs + (periodsSinceAnchor(timeMs, schedule) + 1) * schedule.periodMs;
}
