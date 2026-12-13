import {
  RADIO_BROWSER_DISCOVERY_URL,
  RADIO_BROWSER_FALLBACK_SERVERS,
  RADIO_BROWSER_TIMEOUT_MS,
  RADIO_STATIONS_PAGE_SIZE,
} from "@/config/radioBrowser";
import {
  toRadioCountries,
  toServerUrls,
  toStationsPage,
  type RadioBrowserCountry,
  type RadioBrowserStation,
} from "@/lib/radio/radioBrowser";
import type { RadioCountry, RadioStationsPage } from "@/types/radio";

/**
 * radio-browser.info client (external service, not the Python host app).
 * Requests go straight from the browser; each one tries the mirrors in turn.
 */

const withTimeout = (signal?: AbortSignal) => {
  const timeout = AbortSignal.timeout(RADIO_BROWSER_TIMEOUT_MS);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
};

async function getJson(url: string, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: withTimeout(signal),
  });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  return response.json();
}

const shuffle = <T>(items: T[]) => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

let serversPromise: Promise<string[]> | null = null;

/**
 * Discovered mirrors in random order (spreads load, as the API asks), then the fallback list.
 * Discovered once per session.
 */
function getServers(): Promise<string[]> {
  serversPromise ??= getJson(RADIO_BROWSER_DISCOVERY_URL)
    .then(toServerUrls)
    .catch(() => [])
    .then((found) => [...new Set([...shuffle(found), ...shuffle(RADIO_BROWSER_FALLBACK_SERVERS)])]);
  return serversPromise;
}

async function radioBrowser<T>(path: string, signal?: AbortSignal): Promise<T> {
  let lastError: unknown = new Error("No radio-browser server available");
  for (const server of await getServers()) {
    try {
      return (await getJson(`${server}${path}`, signal)) as T;
    } catch (error) {
      if (signal?.aborted) throw error; // cancelled by TanStack Query: don't try other mirrors
      lastError = error;
    }
  }
  throw lastError;
}

/** Every country that has at least one working station, sorted by name. */
export async function getRadioCountries(signal?: AbortSignal): Promise<RadioCountry[]> {
  const raw = await radioBrowser<RadioBrowserCountry[]>("/json/countries?hidebroken=true", signal);
  return toRadioCountries(Array.isArray(raw) ? raw : []);
}

/** One page of a country's working stations, most voted first, starting at `offset`. */
export async function getRadioStationsPage(
  countryCode: string,
  offset: number,
  signal?: AbortSignal,
): Promise<RadioStationsPage> {
  const params = new URLSearchParams({
    countrycode: countryCode,
    order: "votes",
    reverse: "true",
    hidebroken: "true",
    limit: String(RADIO_STATIONS_PAGE_SIZE),
    offset: String(offset),
  });
  const raw = await radioBrowser<RadioBrowserStation[]>(`/json/stations/search?${params}`, signal);
  return toStationsPage(Array.isArray(raw) ? raw : [], offset, RADIO_STATIONS_PAGE_SIZE);
}
