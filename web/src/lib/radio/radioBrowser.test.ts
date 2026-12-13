import { describe, expect, it } from "vitest";

import {
  filterCountries,
  stationColors,
  stationPageCount,
  toRadioCountries,
  toRadioStation,
  toServerUrls,
  toStationsPage,
  toTopStations,
} from "@/lib/radio/radioBrowser";

describe("toServerUrls", () => {
  it("keeps unique radio-browser hosts as https URLs", () => {
    expect(
      toServerUrls([
        { name: "de1.api.radio-browser.info", ip: "1.2.3.4" },
        { name: "DE1.api.radio-browser.info", ip: "::1" },
        { name: "evil.example.com" },
        { name: 42 },
      ]),
    ).toEqual(["https://de1.api.radio-browser.info"]);
  });

  it("returns nothing for unexpected payloads", () => {
    expect(toServerUrls({ servers: [] })).toEqual([]);
  });
});

describe("toRadioCountries", () => {
  it("filters, de-duplicates by code and sorts by name", () => {
    const countries = toRadioCountries([
      { name: "Germany", iso_3166_1: "DE", stationcount: 5000 },
      { name: "Austria", iso_3166_1: "at", stationcount: 900 },
      { name: "Deutschland", iso_3166_1: "DE", stationcount: 3 },
      { name: "Nowhere", iso_3166_1: "", stationcount: 10 },
      { name: "Empty", iso_3166_1: "EM", stationcount: 0 },
    ]);
    expect(countries).toEqual([
      { code: "AT", name: "Austria", stationCount: 900 },
      { code: "DE", name: "Germany", stationCount: 5000 },
    ]);
  });
});

describe("toRadioStation", () => {
  it("prefers the resolved URL and uses the first tag as genre", () => {
    const station = toRadioStation({
      stationuuid: "abc",
      name: " Radio One ",
      url: "http://example.com/playlist.pls",
      url_resolved: "https://example.com/stream.mp3",
      favicon: "https://example.com/logo.png",
      tags: "pop,dance",
      countrycode: "de",
      votes: 12,
    });
    expect(station).toMatchObject({
      id: "abc",
      name: "Radio One",
      genre: "Pop",
      kind: "stream",
      url: "https://example.com/stream.mp3",
      favicon: "https://example.com/logo.png",
      countryCode: "DE",
      votes: 12,
    });
  });

  it("falls back to url, codec and a generic name", () => {
    const station = toRadioStation({
      stationuuid: "x",
      url: "http://a.b/live",
      url_resolved: "",
      codec: "MP3",
      favicon: "",
    });
    expect(station).toMatchObject({
      name: "Unnamed station",
      genre: "MP3",
      url: "http://a.b/live",
      favicon: undefined,
    });
  });

  it("rejects stations without an id or a playable http(s) URL", () => {
    expect(toRadioStation({ url: "https://a.b/live" })).toBeNull();
    expect(toRadioStation({ stationuuid: "x", url: "javascript:alert(1)" })).toBeNull();
  });
});

describe("toTopStations", () => {
  it("sorts by votes, drops invalid and duplicate stations, and caps the list", () => {
    const top = toTopStations(
      [
        { stationuuid: "a", url: "https://a", votes: 1 },
        { stationuuid: "b", url: "https://b", votes: 30 },
        { stationuuid: "b", url: "https://b", votes: 30 },
        { stationuuid: "c", url: "", votes: 99 },
        { stationuuid: "d", url: "https://d", votes: 10 },
      ],
      2,
    );
    expect(top.map((s) => s.id)).toEqual(["b", "d"]);
  });
});

describe("toStationsPage", () => {
  const raw = (ids: string[]) => ids.map((id) => ({ stationuuid: id, url: `https://${id}` }));

  it("points at the next page after a full response", () => {
    const page = toStationsPage([...raw(["a", "b"]), { stationuuid: "bad", url: "" }], 30, 3);
    expect(page.stations.map((s) => s.id)).toEqual(["a", "b"]);
    expect(page.nextOffset).toBe(33);
  });

  it("ends after a short or empty response", () => {
    expect(toStationsPage(raw(["a"]), 0, 3).nextOffset).toBeNull();
    expect(toStationsPage([], 60, 3)).toEqual({ stations: [], nextOffset: null });
  });
});

describe("stationPageCount", () => {
  it("rounds up and never goes below one page", () => {
    expect(stationPageCount(61, 30)).toBe(3);
    expect(stationPageCount(60, 30)).toBe(2);
    expect(stationPageCount(0, 30)).toBe(1);
  });
});

describe("stationColors", () => {
  it("is deterministic", () => {
    expect(stationColors("abc")).toEqual(stationColors("abc"));
    expect(stationColors("abc")[0]).toMatch(/^hsl\(\d+ 80% 55%\)$/);
  });
});

describe("filterCountries", () => {
  const countries = [
    { code: "CI", name: "Côte d'Ivoire", stationCount: 1 },
    { code: "DE", name: "Germany", stationCount: 1 },
  ];

  it("matches names ignoring case and accents", () => {
    expect(filterCountries(countries, "cote").map((c) => c.code)).toEqual(["CI"]);
    expect(filterCountries(countries, "GERM").map((c) => c.code)).toEqual(["DE"]);
  });

  it("matches the exact country code and returns everything for an empty query", () => {
    expect(filterCountries(countries, "de").map((c) => c.code)).toEqual(["DE"]);
    expect(filterCountries(countries, "  ")).toHaveLength(2);
  });
});
