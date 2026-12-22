# CLAUDE.md

Guidance for Claude (and humans) contributing to **Forza Infotainment**: an external infotainment screen for
Forza Horizon 6, fed by the game's UDP "Data Out" telemetry.

## Project shape

Two parts, one repo:

| Part | Path | Stack |
| --- | --- | --- |
| Host app | `forza_infotainment/` | Python 3.10+, asyncio, aiohttp, PySide6 (Qt desktop UI) |
| Infotainment screen | `web/` | React 19, Vite, TypeScript, Tailwind v4, shadcn/ui (Radix), Zustand, TanStack Query, react-router, dayjs, Leaflet, uPlot |

```
Forza ──UDP──▶ TelemetryListener ──▶ TelemetryHub ──WebSocket /ws──▶ React app ──▶ telemetryStore (Zustand)
                                          ▲
                 WebServer (aiohttp) serves web/dist + /ws + /api/status on ONE port (default 8080)
```

The Python app serves the **built** web app (`web/dist`). In dev, Vite (5173) proxies `/ws` and `/api` to 8080, so
frontend code always uses **same-origin URLs**. Never hard-code hosts or ports in the frontend.

## Commands

```bash
launch.bat                                   # Windows: first-run setup + start the desktop app
.venv\Scripts\python -m forza_infotainment   # desktop app  (--headless for no UI, --help for options)
.venv\Scripts\python tools\simulate_forza.py # fake 60 Hz telemetry, car drives a loop on the map (--drag: drag runs)
.venv\Scripts\python -m pytest -q            # Python tests
cd web && npm run dev                        # Vite dev server (needs the Python app on :8080)
cd web && npm run lint && npm test && npm run build   # web checks (build also type-checks)
.venv\Scripts\python tools\release.py patch  # bump the version everywhere + open a release PR (see CONTRIBUTING.md)
```

If pip fails with `CERTIFICATE_VERIFY_FAILED` (TLS-inspecting antivirus or proxy), add `--use-feature=truststore`.

## Definition of done

Before calling a change finished, run what applies, and report failures honestly:

1. `python -m pytest -q` (Python changes)
2. `npm run lint`, `npm test`, `npm run build` in `web/` (web changes; the build also runs `tsc -b`)
3. For UI changes, run the Python app + `tools/simulate_forza.py` + `npm run dev` and check the screen in a browser.
   Test at a landscape tablet size (e.g. 1366×800); the layout targets landscape tablets and monitors.
4. Rebuild `web/dist` when the Python app should serve the change.

CI (`.github/workflows/ci.yml`) runs the same checks on every push/PR.

**GitHub Action (`@claude`):** `.github/workflows/claude.yml` runs Claude on issues and comments that mention
`@claude`, only when the repository owner writes it, and uses the latest Opus model. Its Linux runner has the Python test dependencies (no PySide6) and `web/node_modules`, and only these
command forms are allowed: `python -m pytest ...`, `npm --prefix web run lint`, `npm --prefix web test`,
`npm --prefix web run build`. Use them exactly (no `cd web && ...`), and skip step 3 (no browser there): say so
in the PR instead.

## Python host app (`forza_infotainment/`)

- **Threading model:** `backend.py` runs one asyncio loop on a background thread. All socket and server work
  happens on that loop. Front ends (Qt GUI, headless CLI) call the thread-safe `Backend` methods, which return
  `concurrent.futures.Future`s, and read state via `Backend.snapshot()` (an immutable dataclass).
  Never touch aiohttp or transport objects from the Qt thread.
- **Qt:** results from the loop thread reach widgets through Qt `Signal`s (queued). Blocking work (e.g. LAN IP
  discovery) runs in `QThreadPool`, never on the UI thread. Pages live in `ui/pages/`; shared widgets in `ui/widgets.py`;
  colors and QSS in `ui/theme.py`.
- **Packets:** `telemetry/packet.py` holds the layouts (`sled`, `fm7_dash`, `fh_dash`, `fm2023_dash`), selected by
  packet size. `fh_dash` (324 B, the FH4/FH5 layout) is the *assumed* FH6 layout, not confirmed; unknown sizes
  ≥ 324 B fall back to it. Add new layouts to `FORMATS`.
- **Wire format:** JSON keys are **camelCase**. Raw Forza fields keep Forza names; unit conversions go in `derived`.
  Non-finite floats are sanitised (`allow_nan=False`). **If you change a field, update
  `web/src/types/telemetry.ts` in the same change.**
- **WebSocket:** `server/hub.py` sends only the newest packet, rate-limited (`ws_max_rate_hz`). Messages: `hello`,
  `telemetry`, `status`, `radio`, `pong`. Slow clients are dropped, never queued. Clients may send `ping`, `keyPress`
  and `radio`.
- **Key relay:** `keyboard.py` presses keys for the web app's auto gearbox (Windows `SendInput`, no-op elsewhere).
  The host is only a relay: shift decisions live in the web app. Keep the allowlist (single letters and digits) since
  any LAN client can send `keyPress`. Tests inject a fake keyboard (`Backend(cfg, keyboard=...)`); never let a test
  press real keys.
- **Host radio:** `host_radio.py` validates `radio` commands (http/https URLs only: any LAN client can send them) and
  defines the player protocol; `ui/radio_player.py` plays with Qt Multimedia on the Qt thread (commands arrive via a
  queued signal; state goes back through the hub's listener onto the loop). Headless runs use `NullRadioPlayer`. The
  host only plays what the web app asks for. Tests inject a fake player (`Backend(cfg, radio=...)`); never play real
  audio in tests.
- **Security (keep these):** no CORS headers on `/api/*`; `/ws` rejects browser handshakes whose `Origin`
  doesn't match `Host` (the Vite proxy rewrites `Origin` in dev); the static handler rejects path traversal; responses never
  echo local filesystem paths; static files get explicit Content-Types (Windows' MIME DB lacks WebP/AVIF).
- **Car database:** `storage/` keeps the FH6 car list and per-car stats in SQLite (`data.db` next to the config).
  All SQLite calls run on `CarService`'s single worker thread, never on the loop or Qt thread. Car list imports
  upsert and never delete; a bundled import never overwrites a downloaded name. Per-car records are owned by the
  **web app**: it decides what a record is and saves it with `PUT /api/cars/{ordinal}/stats/{rating}` (records are kept
  per ordinal and rating, i.e. PI; tied records such as the quarter mile time and speed go in `TIED_KEYS`); the host stores exactly
  what it receives (validated in `storage/stats.py`) and never records from telemetry. New record types go in
  `STAT_FIELDS` plus the matching column in the `car_stats` table (same name and order; a test checks it). `Database` logs every write at INFO as `DB write: ...` (shown on the Logs page);
  keep that for any new write method. Tests must set `database_path` to a temp file and `car_list_auto_update=False`.
  Refresh the bundled list with `tools/update_car_list.py`. The bundled `data/fh6_car_features.json` (ordinal ->
  `convertible` | `track` | `drift`, hand-maintained; types validated in `storage/car_features.py`, not by the schema) is copied into `car_features` on startup when its hash changes; it is the
  table's only source, so an import replaces the table. `GET /api/cars/{ordinal}` returns it as `toggle`.
- **Config** is a validated dataclass persisted atomically to `%APPDATA%\ForzaInfotainment\config.json`; logs go to
  `...\logs\`. Bind or port failures are surfaced in the UI, never as crashes.
- Tests live in `tests/`. Backend tests use real sockets on free ports, plus `tools/simulate_forza.build_packet`.

## Web app (`web/`)

### Structure (follow it, do not invent new top-level folders)

```
src/app/          root, routes (routes.ts), providers (QueryClient, Tooltip, Toaster, theme sync), ErrorBoundary
src/api/          plain async functions only (fetch wrapper in http.ts). No React here.
src/hooks/queries TanStack Query hooks: one hook per file, keys from queryKeys.ts, re-exported in index.ts
src/hooks/        generic hooks (useClock, useWakeLock, useFullscreen, useMediaQuery)
src/stores/       Zustand stores
src/lib/          framework-agnostic logic (telemetry client, map calibration math, formatting) + unit tests
src/config/       env/endpoints, map image + shipped calibration, radio-browser mirrors
src/types/        shared types (telemetry wire format, radio)
src/components/ui shadcn/ui primitives      src/components/layout  shell, gear rail, dock
src/features/<x>/ feature code: components/, hooks/, lib/ local to the feature
```

### Rules

- **Live data lives in Zustand** (`telemetryStore`). `features/telemetry/TelemetryConnection` is the only WebSocket
  owner; it coalesces packets to **one store update per animation frame**. Send to the host only via
  `telemetryStore.sendToHost`. The one exception to coalescing: headless services that measure time between samples
  (the Dragy timer) get every packet via `onTelemetryPacket` (`lib/telemetry/packetListeners.ts`), since animation
  frames stop in background tabs; never render from it. Subscribe with **narrow selectors**
  (use `useShallow` for objects). Never put telemetry in React context or component state.
- **Server state goes through TanStack Query:** API function in `src/api/`, hook in `src/hooks/queries/`, keys from
  `queryKeys`/`mutationKeys`. UI-side effects such as toasts belong at the call site
  (see `features/dragy/DragyTracker.tsx`).
- **Headless services mount at the app root** (`App.tsx`): `TelemetryConnection`, `RadioEngine`, `AutoGearbox`,
  `DragyTracker` (active only while the Dragy screen is open: it must not record otherwise) and `NavigationEngine`
  (GPS route for `navigationStore`). Screens and menus
  must never own long-lived resources. This is why the radio keeps playing when menus open.
- **Pages** (react-router, paths in `app/routes.ts`): the dashboard (`/`, the shell) and instrument clusters
  (`/cluster/:clusterId`), which replace the dashboard entirely (no gear rail, dock, screens or dashboard map). Root
  services stay mounted across pages; anything that must only run on the dashboard checks `useMatch("/")` (see
  `DragyTracker`).
- **Instrument clusters** live in `features/clusters/designs/<name>/` and are registered in `features/clusters/registry.ts`.
  They are mostly visual: read the car through the kit's hooks (`hooks/useClusterReadings.ts`) and draw with its
  components (`ClusterStage`, `Dial`, `ArcGauge`, `ClusterMap`), never by reading `telemetryStore` or converting units
  themselves; new shared logic goes into the kit (`lib/` with tests). They must fit any screen, phones in portrait
  included. See `docs/web.md` (Instrument clusters).
- **Screens** are registered in `features/screens/registry.ts` (lazy-loaded) with an id from `screenIds.ts` and a
  `coverage`: `"map"` (over the map) or `"map-and-details"` (Settings). The gear rail and dock always stay visible.
  Dock entries are data in `features/menu/menuItems.ts` (`type: "screen"` or `type: "action"`).
- **Persisted stores** (`settings`, `radio`, `map-calibration`, `gearbox`, `keybinds`, `ui`, `live-chart`, `navigation`, `map-markers`) use `persist` with a `name` (`fi.*`), a `version`,
  and `partialize`. Never persist functions or play state. Bump `version` (and migrate) when the shape changes.
- **UI components:** add primitives with `npx shadcn@latest add <name>`, which generates into `src/components/ui`.
  Class merging uses the `cn` package (`@/lib/utils`), not clsx/tailwind-merge. Use theme tokens
  (`bg-panel`, `text-muted-foreground`, `bg-success`, ...) from `index.css`; dark is default, light must keep working.
  Icons: `lucide-react`. Toasts: `sonner` (`toast.*`); give repeatable error toasts an `id` to dedupe.
- **TypeScript constraints:** `erasableSyntaxOnly` is on, so no enums, namespaces, or constructor parameter
  properties. Use the `@/` import alias. Keep component files exporting components only (react-refresh lint);
  shadcn files are exempt.
- Touch-first kiosk UI: large hit targets (≥ 44 px), no text selection except inputs, no hover-only affordances.
- Dates and durations: `dayjs` (see `lib/format.ts`). Units: respect `settingsStore.speedUnit` / `tempUnit`.

### Map and calibration (important)

- `src/config/map.ts` holds `MAP_CONFIG` (active image) and `DEFAULT_CALIBRATION` (shipped for that map), plus the
  `PLACEHOLDER_*` pair. Calibrations are keyed by **map `id`**: give a new image a new id.
- Coordinates: Forza world **X/Z (metres)** → image **pixels** (x right, y down) via `lib/map/calibration.ts`
  (least-squares similarity for 2+ points, affine for 3+). Leaflet uses `CRS.Simple`; convert only through
  `features/map/lib/coords.ts` (`lat = -y`, `lng = x`).
- Re-encoding the map is fine **only at the same pixel size**; otherwise the calibration breaks.
- The season maps are cut into 512 px WebP tiles (`web/public/maps/tiles/<season>/{x}/{y}.webp`, `MAP_CONFIG.tiles`)
  by `tools/make_map_tiles.py`, so only the tiles in view are loaded and drawn (a single 8192 px image is too heavy for
  weaker devices). There is one tile level at full resolution: the browser scales it for every zoom. Each tile repeats
  2 px of its neighbours (bleed) and `features/map/lib/seamlessTileLayer.ts` draws them overlapping, so no seams show
  at fractional zoom or in the car view's 3D transform. Cut tiles from full-quality originals, never from WebPs.
- **GPS navigation** (experimental, off until Settings → Features → GPS navigation, `settingsStore.gpsNavigation`;
  anything new for it must stay hidden while that is off): routes follow `public/maps/roads.json` (road polylines in map pixels, tagged with the map id; made
  by `tools/make_road_network.py`). The data's road ends often stop short of (or overshoot) the road they join, so
  `lib/navigation/roadGraph.ts` bridges small gaps, joins a road drawn twice where its two lines cross, and treats
  other mid-road crossings (junction or bridge, unknown) as penalised links that a reroute avoids once the car has
  gone past one; keep that logic pure and tested. Landmark destinations go in `config/landmarks.ts`. See
  `docs/web.md` (Expanded map and GPS navigation).
- **Map markers** (experimental, off until Settings → Features → Map markers, `settingsStore.mapMarkers`; anything new
  for them must stay hidden while that is off): `public/maps/markers.json`, converted from fh6hub's marker list by
  a local script outside the repo. Markers are on fh6hub's own map image; the file's `toWorld` takes them to world
  X / Z, and they reach this map through the active calibration like the car (`lib/markers/`). Each `markerType` needs
  its own colour and lucide icon in `config/markers.ts`, and may have a 48 px PNG icon
  (`public/maps/marker-icons/<markerType>.png`, its `image`; a test checks the file exists). In the car view, markers that must look as on the north-up map are
  drawn flat over the tilted map with `CarViewOverlay` (only those on screen, moved by transform), never inside it with
  per-frame CSS variables: restyling hundreds of markers every frame made the car view crawl. See `docs/web.md` (Map
  markers).
- **Per-frame cost (phones and tablets):** the map moves on every frame while following the car, so code that
  reacts to map moves or new packets must do almost nothing then. Lines go through `lazySvgRenderer` (redraws only
  when the view leaves the drawn area; don't pass Leaflet's own renderer); don't change a line's points or
  `pathOptions` every frame (memoise, throttle or step them); keep only markers near the view on the map; never set
  inherited CSS variables on the map per frame; never select per-packet values (`lastPacketAt`, `seq`, the whole
  packet) in components that wrap the map. See `docs/web.md` (Smooth on slow devices).
- Season maps (`MAP_CONFIG.seasonUrls`) share the map's `id` and calibration, so they must keep one layout. The
  Auto season comes from `SEASON_SCHEDULE` (weekly, Thursday 14:30 UTC) via the pure `lib/map/season.ts`.
- Ship calibrations by exporting from the in-app panel and pasting into `DEFAULT_CALIBRATION`. Keep the math pure
  and covered by `calibration.test.ts`.

### Radio

Stations come from the external **radio-browser.info** API, called directly from the browser (`src/api/radioBrowser.ts`,
mirror list in `src/config/radioBrowser.ts`, pure mapping + tests in `src/lib/radio/`). The Media screen shows a
country list, then that country's stations by votes, in pages of 30; `radioStore` persists the country, the selected station
and its list. `kind: "stream"` → `<audio>`, `kind: "embed"` → hidden iframe. UI talks only to `radioStore`; only
`RadioEngine` touches media elements; with `settingsStore.radioOnHost` it plays nothing and `useHostRadio` drives the
host's player instead. This is the one place the frontend talks to a non-same-origin host.

## Repository hygiene

- **Never commit** `.venv/`, `node_modules/`, `web/dist/`, PyInstaller `build/`, `dist/`, `*.spec`, `.env*`
  (except `web/.env.example`), logs, or personal settings (`.claude/settings.local.json`).
- **Map images:** only files explicitly whitelisted in `.gitignore` are tracked (`tiles/`, `placeholder.svg`,
  `roads.json`, `markers.json`, `marker-icons/`).
  Keep each published file well under 50 MB (GitHub's warning threshold). Large originals stay local and **outside**
  `web/public/`, because Vite copies everything in `public/` into every build and the `.exe`.
- Line endings are normalised by `.gitattributes` (LF; `.bat`/`.ps1` CRLF).
- Never put personal data (names, emails, local paths) in code, docs, or requests to external services.
- Versions are kept in sync in `pyproject.toml`, `forza_infotainment/__init__.py`, `web/package.json` and
  `web/package-lock.json`. Change them only with `tools/release.py` (it opens a release PR; merging it makes the
  Release workflow build and publish `vX.Y.Z`). A new file holding the version goes in its `VERSION_FILES`.
- License: MIT for code. The map artwork and the marker icons are not covered (see README).

## Working style for contributors

- Prefer extending existing modules and patterns over adding new libraries. If a library is truly needed, say why.
- Keep modules small and single-purpose. Put pure logic in `lib/` with tests; keep components presentational where
  practical.
- Document changes in the same change: `README.md` is for players (non-technical: what it does, setup, troubleshooting);
  technical detail goes in `docs/host.md` (host app, API, WebSocket, database, config), `docs/web.md` (screen
  features and implementation) or `docs/architecture.md` (how the parts fit, threading, security model); contributor
  setup, commands and release steps go in `CONTRIBUTING.md`. `web/README.md` is only a pointer to these.
- When unsure about FH6 specifics (menu names, packet layout), say so in docs and code comments rather than
  presenting assumptions as fact.
