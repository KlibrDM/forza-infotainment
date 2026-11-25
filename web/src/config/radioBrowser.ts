/**
 * radio-browser.info (https://api.radio-browser.info): a free, community-run
 * directory of internet radio stations. It is called directly from the browser
 * (the API sends CORS headers); nothing goes through the Python host app.
 *
 * The API is served by several mirrors. They are discovered at runtime from
 * `RADIO_BROWSER_DISCOVERY_URL` and tried first; the fallback list is tried after them.
 * Mirror names change over time, so the fallback list may need updating.
 */
export const RADIO_BROWSER_DISCOVERY_URL = "https://all.api.radio-browser.info/json/servers";

export const RADIO_BROWSER_FALLBACK_SERVERS = [
  "https://de1.api.radio-browser.info",
  "https://de2.api.radio-browser.info",
];

/** How many stations to show per country (ordered by votes). */
export const RADIO_TOP_STATIONS_LIMIT = 20;

/** Per-request timeout before trying the next mirror. */
export const RADIO_BROWSER_TIMEOUT_MS = 8_000;
