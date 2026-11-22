# Forza Infotainment – web app

A Tesla-style infotainment screen for Forza Horizon 6. It reads live telemetry over the WebSocket of the Python
host app (`../forza_infotainment`), which also serves the production build (`dist/`).

**Stack:** React 19 · Vite · TypeScript · Tailwind CSS v4 · shadcn/ui (Radix) · Zustand · TanStack Query · dayjs ·
Leaflet (react-leaflet) · sonner · lucide-react · vitest.

## Scripts

```bash
npm run dev       # Vite on :5173, proxies /ws and /api to the Python app on :8080
npm run build     # type-check + production build into dist/ (served by the Python app)
npm run lint
npx vitest run    # unit tests (map calibration math)
```

To develop without the game, run the host app and the packet simulator from the repo root:

```bash
.venv\Scripts\python -m forza_infotainment --headless
```

```bash
.venv\Scripts\python tools\simulate_forza.py
```

Set `VITE_DEV_BACKEND` if the Python app is not on `http://localhost:8080`. `VITE_WS_URL` overrides the WebSocket URL
at build time; users can also override it at runtime in Settings → Connection.

## Layout

```
┌────┬──────────────┬─────────────────────────────┐
│ P  │   Vehicle    │                             │
│ R  │   details    │   Map  (screens open here)  │
│ N  │              │                             │
│ D  ├──────────────┴─────────────────────────────┤
│    │   Dock: menu items            Mini player  │
└────┴────────────────────────────────────────────┘
```

Screens open over the map. **Settings** opens over the map and the details panel. The gear rail and dock stay visible.

**Map views** (top-right buttons on the map): the default north-up map, or a **car view** (navigation icon) where the
map rotates around the car so it always points up, the car sits near the bottom of the map, and the map is tilted in
perspective like a GPS. Car view always follows the car and disables dragging; use the compass button to go back. The
choice is remembered, and calibration always uses the north-up view. Implemented in
`features/map/components/CarCentricFrame.tsx` (CSS transforms; tilt/anchor constants at the top of the file).

## Project structure

```
src/
  app/                 App root, providers (Query, Tooltip, Toaster, theme), error boundary
  api/                 HTTP functions (fetch wrapper, server status, cars – mock)
  hooks/
    queries/           TanStack Query hooks + query-key factory (one hook per file)
    useClock, useWakeLock, useFullscreen
  stores/              Zustand stores
    telemetryStore     live data from the WebSocket (packet, status, trail)
    settingsStore      persisted user preferences
    uiStore            active screen, map mode
    radioStore         station, play intent, volume (persisted)
    mapCalibrationStore  per-map calibration points (persisted)
  lib/
    telemetry/         framework-agnostic WebSocket client (reconnect, ping)
    map/calibration.ts world→image transform math (+ tests)
    format.ts          units, lap times (dayjs)
  config/              env/endpoints, map image, radio stations
  components/
    ui/                shadcn/ui primitives (add more: npx shadcn@latest add <name>)
    layout/            InfotainmentShell, GearRail, Dock
  features/
    telemetry/         TelemetryConnection (WebSocket → store), link status hook
    vehicle/           details panel and its widgets
    map/               Leaflet map, car marker, trail, follow, calibration UI
    radio/             RadioEngine (headless audio), MiniPlayer, RadioScreen
    screens/           screen registry, overlay host, placeholder screens
    settings/          Settings screen and sections
    menu/              dock menu definitions
    registration/      "Register Car" action (mutation + toast)
  types/               telemetry + radio types
```

## Data flow

`TelemetryConnection` owns the WebSocket and coalesces packets (up to 60 Hz) into one `telemetryStore` update per
animation frame. Components subscribe with narrow selectors. Message types: `hello`, `telemetry`, `status`, `pong`
(see `src/types/telemetry.ts`).

## Adding your map

1. Put the image in `public/maps/` (jpg/png/webp).
2. In `src/config/map.ts` set `imageUrl`, `width`, `height` (the image's pixel size), a new `id`, and optionally
   `zoom`: `min`, `max` and `initial` zoom for each view (`north` and `car`; 0 = 1:1 pixels, each +1 doubles the
   size). The map jumps to a view's `initial` zoom when the app starts and whenever you switch to that view.
3. Open the app, tap the **crosshair** button on the map (or Settings → Map → Calibrate):
   - drive to a recognisable spot → **Capture car position** → tap the same spot on the map
   - repeat for 4+ points spread across the map; drag pins to fine-tune
   - the panel shows per-point error and RMS. Dashed lines show where the fit places each point.
   - use **Mirror Z** (2-point similarity) or **Heading offset** if the car moves or points the wrong way
4. **Export** the calibration and paste the JSON into `DEFAULT_CALIBRATION` in `src/config/map.ts`, so every device
   starts calibrated. Calibrations are stored per map `id` in localStorage; **Import** loads an exported file.

The math (`src/lib/map/calibration.ts`) is a least-squares **similarity** (2+ points) or **affine** (3+ points)
transform from Forza world X/Z (metres) to image pixels. For very large maps (> ~16k px), switch `ImageOverlay` in
`LiveMap.tsx` to a `TileLayer` with pre-cut tiles.

## Adding radio stations

Edit `src/config/radioStations.ts`. Use `kind: "stream"` for a direct audio URL (played by an `<audio>` element) or
`kind: "embed"` for an embeddable player URL (rendered in a hidden iframe). The `RadioEngine` is mounted at the app
root, so opening or closing screens never stops playback.

## Register Car

`useRegisterCarMutation` (`src/hooks/queries`) calls `registerCar` in `src/api/cars.ts`, which is a mock with a fake
delay. Replace its body with a real `http(...)` POST when the backend exists.
