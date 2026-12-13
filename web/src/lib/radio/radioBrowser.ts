import type { RadioCountry, RadioStation, RadioStationsPage } from "@/types/radio";

/** Raw `/json/countries` item (only the fields we use). */
export type RadioBrowserCountry = {
  name?: string;
  iso_3166_1?: string;
  stationcount?: number;
};

/** Raw `/json/stations/...` item (only the fields we use). */
export type RadioBrowserStation = {
  stationuuid?: string;
  name?: string;
  url?: string;
  url_resolved?: string;
  favicon?: string;
  tags?: string;
  countrycode?: string;
  codec?: string;
  votes?: number;
};

/** Mirror list from `/json/servers` → unique https base URLs. */
export function toServerUrls(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const names = raw
    .map((s: { name?: unknown }) => (typeof s?.name === "string" ? s.name.trim().toLowerCase() : ""))
    .filter((name) => /^[a-z0-9.-]+\.radio-browser\.info$/.test(name));
  return [...new Set(names)].map((name) => `https://${name}`);
}

export function toRadioCountries(raw: RadioBrowserCountry[]): RadioCountry[] {
  const byCode = new Map<string, RadioCountry>();
  for (const c of raw) {
    const code = c.iso_3166_1?.trim().toUpperCase() ?? "";
    const name = c.name?.trim() ?? "";
    const stationCount = Number(c.stationcount) || 0;
    if (!/^[A-Z]{2}$/.test(code) || !name || stationCount <= 0) continue;
    // The directory can list a code more than once (spelling variants): keep the biggest.
    const existing = byCode.get(code);
    if (existing) {
      if (stationCount > existing.stationCount) byCode.set(code, { code, name, stationCount });
      else existing.stationCount = Math.max(existing.stationCount, stationCount);
    } else {
      byCode.set(code, { code, name, stationCount });
    }
  }
  return [...byCode.values()].sort((a, b) => a.name.localeCompare(b.name));
}

const isHttpUrl = (value: string | undefined): value is string => !!value && /^https?:\/\/\S+$/i.test(value.trim());

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Deterministic two-color gradient so every station keeps the same artwork. */
export function stationColors(seed: string): [string, string] {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  const hue = Math.abs(hash) % 360;
  return [`hsl(${hue} 80% 55%)`, `hsl(${(hue + 40) % 360} 75% 38%)`];
}

export function toRadioStation(raw: RadioBrowserStation): RadioStation | null {
  const id = raw.stationuuid?.trim();
  const url = [raw.url_resolved, raw.url].find(isHttpUrl)?.trim();
  if (!id || !url) return null;
  const tag = raw.tags
    ?.split(",")
    .map((t) => t.trim())
    .find(Boolean);
  const codec = raw.codec?.trim();
  const countryCode = raw.countrycode?.trim().toUpperCase();
  return {
    id,
    name: raw.name?.trim() || "Unnamed station",
    genre: tag ? capitalize(tag) : codec && codec.toUpperCase() !== "UNKNOWN" ? codec : "Radio",
    kind: "stream",
    url,
    favicon: isHttpUrl(raw.favicon) ? raw.favicon.trim() : undefined,
    countryCode: countryCode || undefined,
    votes: Number(raw.votes) || 0,
    colors: stationColors(id),
  };
}

/** Valid, de-duplicated stations, most voted first, capped at `limit`. */
export function toTopStations(raw: RadioBrowserStation[], limit: number): RadioStation[] {
  const seen = new Set<string>();
  const stations: RadioStation[] = [];
  for (const item of raw) {
    const station = toRadioStation(item);
    if (!station || seen.has(station.id)) continue;
    seen.add(station.id);
    stations.push(station);
  }
  return stations.sort((a, b) => (b.votes ?? 0) - (a.votes ?? 0)).slice(0, limit);
}

/**
 * One `/json/stations/search` response (asked for `pageSize` items from `offset`) → a page. A short response (fewer
 * raw items than asked for, before invalid ones are dropped) is the last page, even if the country's station count
 * promised more.
 */
export function toStationsPage(raw: RadioBrowserStation[], offset: number, pageSize: number): RadioStationsPage {
  return {
    stations: toTopStations(raw, pageSize),
    nextOffset: raw.length < pageSize ? null : offset + raw.length,
  };
}

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

/** Case- and accent-insensitive search on the country name or its code. */
export function filterCountries(countries: RadioCountry[], query: string): RadioCountry[] {
  const q = fold(query);
  if (!q) return countries;
  return countries.filter((c) => fold(c.name).includes(q) || c.code.toLowerCase() === q);
}

/**
 * Number of pages for a country's station count (at least 1). The count comes from the country list and can be a
 * little off, so the list also ends at the first short page (`toStationsPage`).
 */
export const stationPageCount = (stationCount: number, pageSize: number) =>
  Math.max(1, Math.ceil(stationCount / pageSize));
