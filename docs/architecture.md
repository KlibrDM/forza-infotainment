# Architecture

How the two halves of Forza Infotainment fit together. For details, see [host.md](host.md) (Python host app) and
[web.md](web.md) (React screen).

## Overview

```
Forza Horizon 6 ──UDP──▶ TelemetryListener ──▶ TelemetryHub ──WebSocket /ws──▶ Screen(s): React app on a
   (Data Out)                                       ▲                           tablet, phone or monitor
                                                    │
Host app (Python): WebServer (aiohttp): web/dist + /ws + /api/*  on one port (default 8080)
                   CarService (SQLite) · key relay (Windows SendInput) · radio player (Qt Multimedia)
```

- The game sends **Data Out** packets (UDP, about 60 per second) to the host app.
- The host decodes each packet and sends the newest one to every connected screen over a WebSocket.
- The host serves the built screen (`web/dist`), the WebSocket (`/ws`) and a small JSON API (`/api/*`) on **one port**
  (default 8080). Screens always use same-origin URLs, so they work from any device that can reach the host.
- In development, Vite (port 5173) proxies `/ws` and `/api` to the host on 8080, so the same URLs work there too.

## Who decides what

The screen is where features live; the host provides what a browser can't do on its own.

| Concern | Owner | Host's role |
| --- | --- | --- |
| Shift points, gear changes, convertible button | Web app (`features/gearbox`, `features/vehicle`) | Presses the key it is asked to (`keyPress`), letters and digits only |
| Performance records (Dragy) | Web app (`features/dragy`) | Stores exactly what it receives (`PUT /api/cars/{ordinal}/stats/{rating}`), never records from telemetry |
| Radio stations and playback | Web app (`radioStore`, `RadioEngine`) | Optionally plays the chosen stream on the PC (`radio` message) |
| Car names, convertible / track / drift list | Host (bundled lists + weekly download) | Serves them through `/api/cars` |
| Map and its calibration | Web app (`config/map.ts`, `mapCalibrationStore`) | None |

## Host app threading

- `backend.py` runs **one asyncio loop on a background thread**. The UDP listener, WebSocket hub and web server all run
  on it.
- Front ends (the Qt desktop app, or the headless CLI) call thread-safe `Backend` methods, which return
  `concurrent.futures.Future`s, and read state through `Backend.snapshot()` (an immutable dataclass). They never touch
  aiohttp or socket objects directly.
- In the Qt app, results reach widgets through queued Qt signals, and blocking work (such as finding LAN addresses)
  runs in `QThreadPool`, never on the UI thread. The host radio player lives on the Qt thread.
- All SQLite calls run on `CarService`'s single worker thread, never on the loop or the Qt thread.

## Web app data flow

- `TelemetryConnection` is the **only** WebSocket owner. It coalesces packets into **one store update per animation
  frame** (`telemetryStore`, Zustand), and components subscribe with narrow selectors. Telemetry never goes into React
  context or component state.
- Services that time events between samples (the Dragy timer) also get every packet through `onTelemetryPacket`,
  because animation frames stop in background tabs.
- Server state (car names, records, host status) goes through TanStack Query.
- Long-lived services (`TelemetryConnection`, `RadioEngine`, `AutoGearbox`, `DragyTracker`, `NavigationEngine`) mount
  at the app root, so opening or closing screens never stops the radio, the gearbox or a GPS route.
- The app has two kinds of page (react-router, `web/src/app/routes.ts`): the dashboard (`/`) and full-screen instrument
  clusters (`/cluster/<id>`). Changing page unmounts the dashboard, map included, but never the root services. The host
  serves the app for any path without a file extension, so a page survives a reload.

## Security model

The host is meant for a **trusted home network**. Anyone on the network can open the screen; that is by design. The
host limits what a screen, or another web page, can make it do:

- No CORS headers on `/api/*`, and `/ws` rejects browser connections whose `Origin` doesn't match the `Host`, so other
  web pages can't read the telemetry or call the API.
- `keyPress` relays only single letters and digits. The screen itself sends none until its **Game controls** setting
  is on.
- `radio` accepts only `http`/`https` URLs.
- The static file handler rejects path traversal, and responses never include local file paths.
- Record writes are validated (known fields, sane ranges) before they are stored.

## Wire format

WebSocket and API JSON uses **camelCase** keys. Raw Forza fields keep Forza's names; unit conversions live in a
`derived` block. Non-finite numbers are never sent. The TypeScript types in `web/src/types/telemetry.ts` mirror the
host's output, so a field change updates both in the same change. See [host.md](host.md#websocket-messages) for the
message list.
