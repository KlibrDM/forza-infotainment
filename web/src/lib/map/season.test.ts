import { describe, expect, it } from "vitest";

import { nextSeasonChange, SEASONS, seasonAt, WEEK_MS, type SeasonSchedule } from "@/lib/map/season";

// Autumn started on Thursday 2026-12-10 at 14:30 UTC; the season changes every week.
const SCHEDULE: SeasonSchedule = { anchorMs: Date.UTC(2026, 11, 10, 14, 30), anchorSeason: "autumn", periodMs: WEEK_MS };
const utc = (iso: string) => Date.parse(iso);

describe("seasonAt", () => {
  it("starts the new season exactly at the change time", () => {
    expect(seasonAt(utc("2026-12-10T14:29:59.999Z"), SCHEDULE)).toBe("summer");
    expect(seasonAt(utc("2026-12-10T14:30:00.000Z"), SCHEDULE)).toBe("autumn");
  });

  it("cycles spring -> summer -> autumn -> winter -> spring, one season per week", () => {
    const weeks = [0, 1, 2, 3, 4, 5].map((w) => seasonAt(SCHEDULE.anchorMs + w * WEEK_MS, SCHEDULE));
    expect(weeks).toEqual(["autumn", "winter", "spring", "summer", "autumn", "winter"]);
  });

  it("holds a season for the whole week", () => {
    expect(seasonAt(utc("2026-12-14T09:00:00Z"), SCHEDULE)).toBe("autumn");
    expect(seasonAt(utc("2026-12-17T14:29:00Z"), SCHEDULE)).toBe("autumn");
    expect(seasonAt(utc("2026-12-17T14:30:00Z"), SCHEDULE)).toBe("winter");
  });

  it("keeps cycling across the new year", () => {
    expect(seasonAt(utc("2026-12-31T14:29:00Z"), SCHEDULE)).toBe("spring");
    expect(seasonAt(utc("2026-12-31T14:30:00Z"), SCHEDULE)).toBe("summer");
    expect(seasonAt(utc("2027-01-01T00:00:00Z"), SCHEDULE)).toBe("summer");
    expect(seasonAt(utc("2027-01-07T14:30:00Z"), SCHEDULE)).toBe("autumn");
    expect(seasonAt(utc("2027-01-14T14:30:00Z"), SCHEDULE)).toBe("winter");
    // 52 weeks (364 days) later it's autumn again, a day earlier in the calendar.
    expect(seasonAt(utc("2027-12-09T14:30:00Z"), SCHEDULE)).toBe("autumn");
  });

  it("handles leap years", () => {
    // 2028-02-24 is 63 weeks after the anchor; the next change falls after 29 Feb.
    expect(seasonAt(utc("2028-02-24T14:30:00Z"), SCHEDULE)).toBe("summer");
    expect(seasonAt(utc("2028-02-29T12:00:00Z"), SCHEDULE)).toBe("summer");
    expect(seasonAt(utc("2028-03-02T14:30:00Z"), SCHEDULE)).toBe("autumn");
  });

  it("works for times before the anchor", () => {
    const weeksBack = [1, 2, 3, 4, 5].map((w) => seasonAt(SCHEDULE.anchorMs - w * WEEK_MS, SCHEDULE));
    expect(weeksBack).toEqual(["summer", "spring", "winter", "autumn", "summer"]);
    expect(seasonAt(utc("2026-01-01T00:00:00Z"), SCHEDULE)).toBe(seasonAt(utc("2026-01-01T00:00:00Z") + 4 * WEEK_MS, SCHEDULE));
  });
});

describe("nextSeasonChange", () => {
  it("returns the following Thursday 14:30 UTC", () => {
    expect(nextSeasonChange(utc("2026-12-11T20:00:00Z"), SCHEDULE)).toBe(utc("2026-12-17T14:30:00Z"));
  });

  it("treats the change time itself as the start of the new season", () => {
    expect(nextSeasonChange(SCHEDULE.anchorMs, SCHEDULE)).toBe(SCHEDULE.anchorMs + WEEK_MS);
    expect(nextSeasonChange(SCHEDULE.anchorMs - 1, SCHEDULE)).toBe(SCHEDULE.anchorMs);
  });

  it("always lands on Thursday 14:30 UTC and advances one season, for years", () => {
    let t = utc("2026-12-11T00:00:00Z");
    for (let i = 0; i < 520; i++) {
      const before = seasonAt(t, SCHEDULE);
      const change = nextSeasonChange(t, SCHEDULE);
      const d = new Date(change);
      expect([d.getUTCDay(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()]).toEqual([4, 14, 30, 0]);
      const after = seasonAt(change, SCHEDULE);
      expect(SEASONS.indexOf(after)).toBe((SEASONS.indexOf(before) + 1) % SEASONS.length);
      t = change;
    }
  });
});
