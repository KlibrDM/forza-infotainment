/**
 * Runtime endpoints. By default everything is same-origin: in production the
 * Python app serves this web app, and in development Vite proxies /ws and /api.
 */

export const APP_VERSION = import.meta.env.VITE_APP_VERSION ?? "1.0.0";

const sameOriginWs = () => {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/ws`;
};

/** WebSocket URL: user override (Settings) > VITE_WS_URL > same origin. */
export function resolveWsUrl(override?: string): string {
  const trimmed = override?.trim();
  if (trimmed) return trimmed;
  return import.meta.env.VITE_WS_URL || sameOriginWs();
}

/** Base URL for the REST API (`/api/...`). */
export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? "";
