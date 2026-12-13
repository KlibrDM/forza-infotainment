/**
 * - `stream`: direct audio stream (mp3/aac/HLS-compatible URL) played by an <audio> element.
 * - `embed`:  third-party player page (iframe). Must allow autoplay to start automatically.
 *
 * Stations from radio-browser.info are always `stream`.
 */
export type RadioStationKind = "stream" | "embed";

export type RadioStation = {
  /** radio-browser `stationuuid`. */
  id: string;
  name: string;
  /** First tag (e.g. "Pop"), or a generic label. */
  genre: string;
  kind: RadioStationKind;
  url: string;
  /** Station logo URL, if the directory has one. */
  favicon?: string;
  /** ISO 3166-1 alpha-2 code, upper case. */
  countryCode?: string;
  votes?: number;
  /** Two colors used for the generated artwork (fallback when there is no logo). */
  colors: [string, string];
};

/** One page of a country's stations; `nextOffset` is null on the last page. */
export type RadioStationsPage = {
  stations: RadioStation[];
  nextOffset: number | null;
};

/** A country in the radio-browser directory. */
export type RadioCountry = {
  /** ISO 3166-1 alpha-2 code, upper case. */
  code: string;
  name: string;
  stationCount: number;
};

export type RadioStatus = "idle" | "loading" | "playing" | "error";
