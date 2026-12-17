# Web app (infotainment screen)

The infotainment screen is a React app in `web/`. It reads live telemetry over the host app's WebSocket and is served,
once built, by the host app (`web/dist`). For how it fits with the host, see [architecture.md](architecture.md); for the
host's API and WebSocket messages, see [host.md](host.md). To set up a dev environment, see
[CONTRIBUTING.md](../CONTRIBUTING.md).

**Stack:** React 19 · Vite · TypeScript · Tailwind CSS v4 · shadcn/ui (Radix) · Zustand · TanStack Query · dayjs ·
Leaflet (react-leaflet) · uPlot (Live chart) · sonner · lucide-react · vitest.

File paths below are relative to `web/src/` (for example `features/dragy/` is `web/src/features/dragy/`), except those
that start with `web/`.

## Environment variables

Set `VITE_DEV_BACKEND` if the Python app is not on `http://localhost:8080` during `npm run dev`. `VITE_WS_URL`
overrides the WebSocket URL at build time; users can also override it at runtime in Settings → Connection.

## Layout

```
┌────┬──────────────┬─────────────────────────────┐
│AUTO│   Vehicle    │                             │
│[D] │   details    │   Map  (screens open here)  │
│ ^  │              │                             │
│(3) │              │                             │
│ v  │ Drive mode   │                             │
│[R] │ Mini player  │                             │
│    ├──────────────┴─────────────────────────────┤
│roof│   Dock: menu items           − Volume +    │
└────┴────────────────────────────────────────────┘
```

Screens open over the map. **Settings** opens over the map and the details panel. The gear rail and dock stay visible.
From `lg` (1024 px) up a spacer balances the volume control so the dock buttons sit in the middle: up to `2xl` it is
as wide as the volume control (`--dock-volume-w` in `index.css`), so the buttons are centred on the dock beside the gear
rail; from `2xl` (1536 px) it is that minus the gear rail (`--rail-w`), so they are centred on the whole screen. Below
`lg` they start on the left.

**Landscape only:** the layout targets landscape screens. On a phone in portrait (narrower than 600 px; the
`narrow-portrait:` variant in `index.css`) `components/layout/LandscapeOverlay.tsx` covers the app and asks for landscape.
Tablets in portrait (600 px and wider, e.g. iPad) still get the app. Where the browser supports fullscreen (Android) the
overlay has a **Go fullscreen** button. Fullscreen (that button or the header one, `hooks/useFullscreen.ts`) also locks
the screen to landscape with the Screen Orientation API. Android browsers support the lock; iPadOS Safari and desktops
don't, so the page keeps turning with the device. iPhone Safari has no fullscreen for web pages, so there the overlay
only shows the text.

**Game controls (Settings → Features):** everything that presses keys in the game is off until the **Game controls**
checkbox is ticked (`settingsStore.gameControls`, `fi.settings` v3, default off). While off, the AUTO button, the drive mode
buttons (Comfort / Dynamic / Sport) and the convertible / track / drift button are hidden, the gear knob still shows the gear but can't be dragged, the headless
`AutoGearbox` does nothing, and `TelemetryConnection` drops every `keyPress` before it reaches the host
(`lib/telemetry/hostMessageGate.ts`), so no feature can press keys behind the setting's back. Unticking it also turns the
auto gearbox off, so ticking it again later never resumes shifting on its own. The page lists what it enables and warns
when the host reports it can't press keys.

**Play radio on the host PC (Settings → Features):** `settingsStore.radioOnHost` (`fi.settings` v4, default off, per
device). While on, the radio makes no sound on this device; see [Radio](#radio). The page warns when the host reports it
can't play audio (`status.audio.hostRadio`, false on a `--headless` host).

**Gear rail:** a dot-matrix strip (`.dot-matrix` in `index.css`) with the AUTO toggle on top and, right below it, a drag
selector (`features/gearbox/components/GearSelector.tsx`, built on `@dnd-kit/core`). The knob shows the current gear and
sits in the **[D]** slot for drive gears, the **[R]** slot for reverse and the middle for neutral ("P" with no game data).
Two chevrons travel with the knob, just above and below it; the one on the active side turns blue. The selector fills
the rail below AUTO: [D] and [R] are up to 320 px apart and move closer on short screens such as a phone in landscape
(`lib/selectorLayout.ts`, never closer than 140 px). FH reports neutral
for a moment on every shift (1 → N → 2), so the knob only shows neutral once it has lasted 300 ms
(`hooks/useDisplayedGear.ts`), and never while a drag-initiated gear change is running (1 → N → R can sit in N longer).
On short screens the rail tightens (44 px buttons, smaller gaps), so with the bottom button it still fits a phone in
landscape down to about 344 px of height.

**Convertible / track / drift mode button:** the bottom of the gear rail has a button that presses the **Toggle
convertible** key once (`features/vehicle/components/CarToggleButton.tsx`). The game uses that key for the roof of a
convertible and for track mode or drift mode on cars that have one, so the icon follows the car: a car for
`"convertible"`, a road for `"track"`, a squiggle for `"drift"` (`CarInfo.toggle` from `GET /api/cars/{ordinal}`, for
the last car seen driving). Cars with none of these get no button, and it is hidden while game
controls are off. It lights up only while held, since the game doesn't
report whether the roof is open or the mode is on.

Below 15 km/h, with live telemetry and game controls on, drag the knob into **[R]** or **[D]** to change gear:

- **Drive → reverse:** one downshift (Q) per gear, each sent 50 ms after telemetry shows the previous shift has landed
  (3rd → 2nd → 1st → R; the neutral shown mid-shift doesn't count), at most one press per 100 ms because the host holds
  each key for 50 ms. A press that leaves the gear unchanged is retried after 500 ms; once the gear has moved into
  neutral the game is shifting, so it waits up to 1.5 s before pressing again (two retries at most, then a toast reports
  the failure).
- **Reverse → drive:** a single upshift (E).
- Neutral can't be selected yet. From neutral, one press either way is assumed to reach R or 1st (not confirmed for FH6).

The logic is in `features/gearbox/lib/gearChange.ts` (+ tests). At these speeds the auto gearbox's RPM rules don't
shift, so the two don't fight.

**Vehicle details panel:** clock and link status, speed / RPM (the gear is in the gear rail), the car's class and PI,
and a top-down car whose front wheels turn with the steering input (`features/vehicle/lib/steering.ts`; Forza only
reports the input, so the drawn lock is a display choice, not the real wheel angle). The lock shrinks smoothly with
speed, like a real car where a small input at speed is a big change of direction: ±30° standing still, 18° at
40 km/h, about 13° at 100 km/h and 10° at 200 km/h, never under 6°. The car fills the height
left in the panel, minus 2rem above and below, without stretching, and is hidden when it would be under 120 px tall,
e.g. on phones. On screens up to 480 px tall (phones; the `short:` variant in `index.css`) the class / PI row is
hidden and the speed readout is smaller. The radio **mini player** (station, status, previous / play-pause / next; tap
the station to open the Media screen) is pinned to the bottom of the panel.

**Auto gearbox:** the **AUTO** button at the top of the gear rail turns it on (shown once Settings → Features → Game
controls is on); **Comfort / Dynamic / Sport** above the
mini player picks the shift points (default Dynamic). Both are remembered (`fi.gearbox` in localStorage). The
headless `AutoGearbox` (mounted in `App.tsx`) checks each telemetry update and sends `{"type":"keyPress","key":...}`
over the WebSocket; the host only presses the key. Keys come from **Settings → Keybinds** (`keybindsStore`, `fi.keybinds`;
defaults E up, Q down in `config/keybinds.ts`; the game must use manual transmission with the same binds). Rules (`features/gearbox/lib/`):

| Mode    | Shift up                     | Shift down                                     |
| ------- | ---------------------------- | ---------------------------------------------- |
| Comfort | ≥ C                          | ≤ min(2000, 0.53 × C)                          |
| Dynamic | relaxed: ≥ C · sporty: ≥ U   | relaxed: as Comfort · sporty: as Sport         |
| Sport   | ≥ U                          | ≤ 0.65 × U (≤ 0.55 × U in 2nd gear)            |

- U = max RPM − max(1000, 15% of max RPM): 6800 for an 8000 RPM engine (downshift at 4420, or 3740 in 2nd).
- C = min(3800, 0.75 × U): 3800 / 2000 on engines above about 6100 RPM; lower-revving engines scale down so Comfort
  always shifts before Sport (4500 RPM engine: 2625 / 1391).
- 2nd gear uses 0.55 because the 1st → 2nd ratio step is usually the largest; at 0.65 an upshift into 2nd could land
  below the downshift point and drop straight back to 1st.

Dynamic switches between the relaxed (Comfort) and sporty (Sport) points with hysteresis (`DynamicLatch`): it turns
sporty as soon as throttle goes above 80% (kickdown), and relaxes only after throttle stays below 45% for 2 s. Between
45% and 80% it keeps its state, so hovering at any throttle never flips the shift points, and lifting off for a corner
keeps the gear instead of upshifting. With keyboard throttle (only 0% or 100%) Dynamic acts like Sport while
accelerating and relaxes 2 s after lifting off.

Always: at least 300 ms between shifts, and the next shift waits until telemetry shows the new gear (up to 1 s). No
shifting in reverse or neutral, while stopped (< 0.5 m/s) or outside a race/free-roam session; no downshift from 1st,
no upshift from 10th. **No upshift unless the car's speed is at least 90% of the fastest wheel's speed** (prevents
cutting power while drifting). Forza reports wheel rotation in rad/s and has no tyre size, so each wheel's rolling
radius is learned while the car drives straight with grip (`traction.ts`, reset on car change); until then the
slowest wheel stands in for the car's speed.

**Top gear:** Forza doesn't report how many gears a car has, so after **3 upshifts in a row from the same gear that
don't change the gear**, that gear is taken as the car's top gear and no more upshifts are requested from it
(`topGear.ts`). The limit is forgotten when the car changes, when telemetry shows a higher gear (for example after
shifting up by hand), or when AUTO is turned off and on again. Downshifts are not affected. Missed key presses (game
not focused) count as failures too, so if the gearbox stops upshifting early, toggle AUTO to reset it.

**Keybinds** (Settings → Keybinds): the keys the host presses in the game. **Shift up** (default E) and **Shift
down** (default Q) are used by the auto gearbox and the gear selector; **Toggle convertible** (default G) is pressed by the
convertible / track / drift mode button at the bottom of the gear rail. Tap a box and type a letter or digit (the only keys the host relays); actions sharing a key are flagged,
and **Reset to defaults** restores E / Q / G. Remembered in `fi.keybinds`; validation in `lib/keybinds.ts`.

**Dock volume:** the right end of the dock has the radio volume: **volume down** and **volume up** buttons (5% per
press, `features/radio/lib/volume.ts`) and a slider you can drag. Changing the volume unmutes.

**Live stats** (dock, layout-list icon) shows the detailed telemetry grouped by category: **Inputs** (throttle, brake,
clutch, handbrake, steering), **Engine** (RPM, power, torque, boost, fuel), **Tyres** (temperature, slip ratio/angle,
combined slip, suspension travel per wheel), **Motion** (speed, lateral/longitudinal/vertical g, pitch, roll,
altitude, distance) and **Session** (position, lap, lap and race times). Power, torque and boost never show below
zero, as in the game's own telemetry screen (see the Live chart below). The **split view** button in its header puts
the screen next to the map instead of over it: the map keeps half of its column and stays usable, and the vehicle
panel stays visible. A screen opts in with `splittable: true` in `features/screens/registry.ts`. Split view needs a
screen at least 1024 px wide (`lg`). Narrower screens hide the button and show the screen full over the map, also when
split view was on (for example after rotating or resizing). The choice is kept, so a wide screen shows split view again.

The **vehicle panel** is 31% of the window wide, but never more than a third of the area beside the gear rail (minus
the gaps), and always between 300 and 440 px (`--details-w` in `components/layout/InfotainmentShell.tsx`). So in split
view on smaller screens the vehicle panel, map and screen are three equal columns, while big screens keep the map
wider. Below 1024 px there is no split view and the panel keeps 300 px, since its content gets cramped below that.

**Live chart** (dock, chart-line icon, after Live stats) draws the last 10, 20 or 30 seconds (**Time frame**,
default 10 s) of the selected values on one chart and supports split view. Cards on top show the live values of **Power**, **Torque**, **Boost**, **Speed**,
**RPM**, **Throttle**, **Brake** and **Gear**; tapping one tracks it on the chart (Power and Torque by default). Power
and speed follow the speed unit setting. Power, torque and boost are clamped at 0 (`nonNegative` in `lib/format.ts`,
shared with Live stats): over UDP they go negative under engine braking (power, torque) and intake vacuum (boost),
which the game's telemetry screen doesn't show, and which would stretch the axes below zero. Implementation
(`features/liveChart/`):

- **uPlot** (canvas, ~25 kB gzipped, only in this screen's lazy chunk) was chosen because it redraws thousands of
  points at 60 fps on weak devices. The chart has no cursor, legend or points: the cards carry the values.
- `LiveChart` subscribes to `telemetryStore` outside React and calls `uPlot.setData` per sample, so React never
  re-renders per sample. Every metric is sampled (selected or not), so a newly selected one already has its history.
  Samples are taken only while `isRaceOn`, so a pause freezes the chart instead of drawing zeros, and a pause longer
  than 0.5 s breaks the lines. The last 30 s are kept whatever the time frame (`HISTORY_S` in `lib/sampleWindow.ts`), so
  a longer time frame shows the past right away; uPlot draws only the samples in view. The history lives only while
  the screen is open.
- **Updates per second** (60 / 30 / 20) limits samples and redraws for slower devices. `SampleGate` (`lib/sampling.ts`)
  lets samples through on a fixed schedule that tolerates packet jitter, so 60 really keeps every 60 Hz packet.
- Each value has its own y axis (alternating left and right) and `scale`. Its labels are in the line's hue, and a cap
  above it (a uPlot `draw` hook) shows its unit, in the same hue, over a short horizontal bar in the line's color. A
  colored vertical axis edge was dropped, since it read like a line in the chart. Text uses `text` from
  `lib/metrics.ts`: the line color on the dark theme, a darker shade of it on the light theme (the light line colors
  are too pale for small text); every text color is at least 4.5:1 against the chart. `axisRange`
  (`lib/axisRange.ts`) picks readable ranges that always split into 4 steps, so one set of grid lines fits every axis,
  and change only when the data crosses a step. Each metric has a minimum range (`floor` / `minTop` in
  `lib/metrics.ts`); the gear uses whole steps and is drawn as steps (reverse = -1, neutral = 0).
- Colors are fixed per metric (never by selection order): the validated 8-color categorical palette, with a step
  for dark and light themes.
- The selection, time frame and rate are remembered (`liveChartStore`, `fi.live-chart` v2 in localStorage; v2 added
  the time frame).

**Dragy** (dock, timer icon, after Live chart) is a performance timer like a Dragy GPS box, and supports split view:

- **Only tracks while the screen is open** (full or split view), and the screen says so. Nothing is timed or saved
  while it is closed; closing it discards the current run and any save still counting down, and reopening it waits
  for a standstill again.
- A run starts when the car launches from a standstill. It times **0-60 mph** and **0-100 mph** (shown as 0-97 and
  0-161 km/h with km/h selected, with the mph target faded next to it: the targets and the saved records are always
  the mph ones), the **quarter mile** (distance integrated from speed; "402 m" is added in km/h) with the **speed at
  the quarter mile**, and the **top speed**.
- Times use the game's packet timestamps and are interpolated between packets. Timed results stop when reached and stay
  shown. If the feed stops mid-run (game paused, lost packets) for more than 0.5 s, targets not reached yet are no
  longer timed in that run; the top speed is still tracked.
- Standing still for **3 s** resets the run and arms the next one; an amber bar shows the countdown (in place of the
  "only tracked while open" notice), and driving off before it ends keeps the run. Countdowns, highlights and status
  changes never shift the layout: the notice and reset line share one slot, and the cards have fixed-height slots. Until the car has stopped once, nothing is timed.
- Each card shows the run's value and the best for this car **at its current rating (PI)**. A result that beats that
  best is saved **2 s** after it is set (`PUT /api/cars/{ordinal}/stats/{rating}`) and the card shows "New record
  saved". The green countdown bar appears only after 0.75 s and fills in the remaining 1.25 s, so a rising top speed
  (which restarts the countdown with every new value) doesn't make it flicker. Results that are not records show no
  countdown and are never saved. A lower time is better; a higher speed is.
  The top speed is saved 2 s after it stops rising, and again if it rises later in the same run.
- The quarter mile time and speed are tied: both are saved when the time is a record, never the speed alone.
- The header shows the car and, on the right, a short run state: Ready, Timing, Run complete, Interrupted (feed gap),
  Stop first (not armed), Paused or No data. It is hidden when the screen is narrower than 576 px (split view on a
  tablet), where the car name needs the room.
- Below the cards, **Best at every rating** lists the car's records at all its ratings, highest PI first (current one highlighted).
- Class badges come from the PI, using the FH6 classes (`classFromPi` in `features/vehicle/lib/carClass.ts`):
  D up to 400, C 401-500, B 501-600, A 601-700, S1 701-800, S2 801-900, R 901-998, X 999. The vehicle panel uses
  the same ranges; the host's `derived.carClass` uses them too.

The timer runs in the headless `DragyTracker` (`features/dragy/`, mounted in `App.tsx` like `AutoGearbox`), which is
active only while `uiStore.activeScreen` is `"dragy"`. It reads every packet through `onTelemetryPacket`
(`lib/telemetry/packetListeners.ts`) instead of the once-per-frame store, so timing also works in a background
tab; the screen reads a per-frame copy from `dragyStore` (not persisted). Right before saving it re-fetches the car's
records, so a record set from another screen is respected. Run logic and record rules are pure and tested
(`features/dragy/lib/`).

**Car stats** (dock, table-dictionary icon, after Dragy) shows the saved records, and supports split view:

- At the top, the **current car** (the last car seen driving, kept while the game is paused: `telemetryStore.lastCar`)
  with one card per record at its current rating (PI): 0-60 mph, 0-100 mph, quarter mile, quarter mile speed, top
  speed. Records it has not set yet show "--".
- Between the current car and its cards, a note (placed and styled like Dragy's) says records are only set while the Dragy screen is open,
  since `DragyTracker` runs only then.
- Below, **All records**: one row per car and rating, from `GET /api/stats/query`. The host filters, sorts and pages
  in SQL, so the screen only ever loads one page (10 rows).
  - **Class checkboxes** (D, C, B, A, S1, S2, R, X): none checked shows every class; checking some shows only those
    (by PI, using the FH6 ranges below).
  - **Car dropdown**: All cars (default), Current car, then every car that has records (`GET /api/stats/cars`).
  - **Every column sorts**: tap a header to sort, tap again to flip. A new column starts best first (shortest time,
    highest speed), names A-Z, dates newest first. Default: rating, highest first. Missing records always sort last.
  - Changing a filter or the sort goes back to page 1. The row of the current car at its current rating is
    highlighted. The table scrolls sideways when the screen is narrow (split view).
- Saving a record (Dragy) invalidates the Car stats queries, so the table is fresh when it is next shown.

Sorting, filter and paging helpers are pure and tested (`features/carStats/lib/`).

**Restored after a refresh:** the open dock screen and the split view choice are remembered (`uiStore`, `fi.ui` in
localStorage), so reloading the page reopens the same screen in the same layout. An unknown screen id (for example
after an update renames one) opens nothing; see `features/screens/lib/screenLayout.ts`. Map calibration mode is not
remembered: a reload always returns to the normal map.

**No data cover:** while the game isn't sending live data (no packets for 2 s, host offline, listener stopped, or
the game paused / in a menu, i.e. `isRaceOn` is false), the map is covered by a gray screen with a satellite-dish
icon and a short hint. The map stays loaded underneath, and dock screens still open over it. Calibration mode is not
covered, so pins can be edited without the game running. Logic in `features/telemetry/lib/gameFeed.ts`; FH6 is
assumed to report pauses through `isRaceOn` like FH4/FH5.

**Map views** (top-right buttons on the map): the default north-up map, or a **car view** (navigation icon) where the
map rotates around the car so it always points up, the car sits near the bottom of the map, and the map is tilted in
perspective like a GPS. Car view always follows the car and disables dragging, as well as pinch, scroll wheel and
double-tap zoom (they zoom around the finger or cursor and would move the car off centre), so only the zoom buttons
zoom; use the compass button to go back. The
choice is remembered, and calibration always uses the north-up view. Implemented in
`features/map/components/CarCentricFrame.tsx` (CSS transforms; tilt/anchor constants at the top of the file). The
car marker turns by the map's own angle (`--map-heading`, set in the same style update), so it always points straight
up, even when the screen lags. The marker has no CSS transition: one restarted every frame made it flicker on slow
devices.

**Map tiles:** each season map (8192 × 8192 px) is cut into 512 px WebP tiles in `public/maps/tiles/<season>/{x}/{y}.webp`
(column, row), so the screen only loads and draws the tiles in view instead of one huge image, which weaker devices
struggle with, especially in the tilted car view. `features/map/components/TileMapLayer.tsx` shows them:
- **One level, full resolution:** `minNativeZoom` and `maxNativeZoom` are 0, so every zoom scales the same tiles, just
  as the browser scaled the single image. Zooming never swaps tile sets.
- **No seams:** every tile file repeats 2 px of its neighbours on each side (`MAP_CONFIG.tiles.bleed`), and
  `features/map/lib/seamlessTileLayer.ts` draws the tiles that much larger, overlapping. Without it, thin gaps show at
  fractional zoom levels and under the car view's 3D transform. It also turns off leaflet.css's `plus-lighter` tile
  blending, which would brighten the overlaps.
- **Preloading:** in north-up view one extra ring of tiles loads around the view, so following the car or dragging
  rarely shows tiles still loading. The car view's map box is already much larger than the screen, so it loads none.
  Tiles load during drags too (`updateWhenIdle: false`, Leaflet waits for the drag to end on mobile by default).
- **Season switch:** the new season's layer goes on top and the old one stays underneath until the new one has loaded
  the view, so the map never flashes empty.
- **Missing tiles:** if no tile in view loads, the map shows a "Map tiles not found" notice.
- Tiles appear without Leaflet's fade-in (`fadeAnimation={false}`), as the single image did.

**Seasons** (top-left buttons on the map): **Auto** (the default) or a pinned **spring / summer / autumn / winter**
map. Auto follows the game's weekly rotation: a new season every Thursday at 14:30 UTC, in the order spring → summer →
autumn → winter → spring. The rotation is `SEASON_SCHEDULE` in `config/map.ts`, anchored on a known change (autumn
started on 2026-12-10); `lib/map/season.ts` counts whole weeks from that anchor in UTC epoch milliseconds, so year
changes, leap days and daylight saving need no special handling (tests in `season.test.ts`). In Auto, the season
showing is tinted; the button's tooltip says when the next change happens (local time).
`features/map/hooks/useMapSeason.ts` re-checks at least once a minute and wakes exactly at the change, so a device
that slept or had its clock changed catches up. All season images share the map's `id` and calibration; the choice
(`settingsStore.mapSeason`) is remembered per device. Maps without `seasonUrls` (the placeholder) hide the buttons.

## Project structure

```
web/src/
  app/                 App root, providers (Query, Tooltip, Toaster, theme), error boundary
  api/                 HTTP functions (fetch wrapper, server status, radio-browser.info, cars)
  hooks/
    queries/           TanStack Query hooks + query-key factory (one hook per file)
    useClock, useWakeLock, useFullscreen, useMediaQuery
  stores/              Zustand stores
    telemetryStore     live data from the WebSocket (packet, status, trail)
    settingsStore      persisted user preferences
    uiStore            active screen, map mode, split view (screen + split persisted)
    radioStore         country, station, play intent, volume (persisted)
    gearboxStore       drive mode, auto gearbox on/off (persisted)
    keybindsStore      keys for shift up / down and convertible (persisted)
    mapCalibrationStore  per-map calibration points (persisted)
    liveChartStore     Live chart values, time frame and update rate (persisted)
  lib/
    telemetry/         framework-agnostic WebSocket client (reconnect, ping)
    map/calibration.ts world→image transform math (+ tests)
    map/season.ts      weekly season rotation: season at a time, next change (+ tests)
    radio/             radio-browser.info response mapping and country search (+ tests)
    format.ts          units, lap times (dayjs)
  config/              env/endpoints, map images + season rotation, radio-browser.info mirrors, default keybinds
  components/
    ui/                shadcn/ui primitives (add more: npx shadcn@latest add <name>)
    layout/            InfotainmentShell, GearRail, Dock
  features/
    telemetry/         TelemetryConnection (WebSocket → store), link status hook
    vehicle/           details panel and its widgets (speed, car identity, steering car diagram), convertible /
                       track / drift mode button (gear rail)
    gearbox/           AutoGearbox (headless), drive mode selector, AUTO toggle, drag gear selector,
                       shift rules and gear-change sequencing (+ tests)
    stats/             Live stats screen (grouped telemetry statistics)
    liveChart/         Live chart screen: uPlot chart, metric cards, sampling, axis ranges (+ tests)
    dragy/             Dragy timer: DragyTracker (headless), screen, run timing and record rules (+ tests)
    carStats/          Car stats screen: current car's records, filterable / sortable / paged records table
    map/               Leaflet map, car marker, trail, follow, calibration UI
    radio/             RadioEngine (headless audio), MiniPlayer, DockVolume, RadioScreen
    screens/           screen registry, overlay host
    settings/          Settings screen and sections
    menu/              dock menu definitions
  types/               telemetry + radio types
```

## Data flow

`TelemetryConnection` owns the WebSocket and coalesces packets (up to 60 Hz) into one `telemetryStore` update per
animation frame. Components subscribe with narrow selectors. Message types: `hello`, `telemetry`, `status`, `radio`,
`pong` (see `types/telemetry.ts` and [host.md](host.md#websocket-messages)). Messages to the host (`ClientMessage`:
`ping`, `keyPress`, `radio`) go through `telemetryStore.sendToHost`, which `TelemetryConnection` points at its socket;
nothing else opens a WebSocket.

Headless services that measure time between samples (the Dragy timer) also get every packet through
`onTelemetryPacket` (`lib/telemetry/packetListeners.ts`), because animation frames stop in background tabs. Nothing
renders from it.

Server state (car names, records, host status) goes through TanStack Query: plain fetch functions in `api/`, one hook
per file in `hooks/queries/`, keys from `queryKeys`.

## Adding your map

1. Put the image in `web/public/maps/` (jpg/png/webp). For a large map (4096 px or more), cut it into tiles instead:
   `python tools/make_map_tiles.py web/public/maps/tiles path/to/map.png` (needs Pillow from `requirements-dev.txt`;
   use the full-quality original, not an already compressed WebP). Then set `url` to the tile template
   (`/maps/tiles/map/{x}/{y}.webp`) and `tiles` to the `--tile-size` and `--bleed` used (defaults 512 and 2).
2. In `config/map.ts` set `url`, `width`, `height` (the image's pixel size), a new `id`, and optionally
   `zoom`: `min`, `max` and `initial` zoom for each view (`north` and `car`; 0 = 1:1 pixels, each +1 doubles the
   size). The map jumps to a view's `initial` zoom when the app starts and whenever you switch to that view.
   For a map with one image per season, also set `seasonUrls` (`spring`, `summer`, `autumn`, `winter`); they must
   all have the same pixel size and layout, since they share the map's `id` and calibration.
3. Open the app, tap the **crosshair** button on the map (or Settings → Map → Calibrate):
   - drive to a recognisable spot → **Capture car position** → tap the same spot on the map
   - repeat for 4+ points spread across the map; drag pins to fine-tune
   - the panel shows per-point error and RMS. Dashed lines show where the fit places each point.
   - use **Mirror Z** (2-point similarity) or **Heading offset** if the car moves or points the wrong way
4. **Export** the calibration and paste the JSON into `DEFAULT_CALIBRATION` in `config/map.ts`, so every device
   starts calibrated. Calibrations are stored per map `id` in localStorage; **Import** loads an exported file.

The math (`lib/map/calibration.ts`) is a least-squares **similarity** (2+ points) or **affine** (3+ points)
transform from Forza world X/Z (metres) to image pixels. Tiled maps use the same pixel coordinates as the whole image.
For very large maps (> ~16k px), tiles at lower resolutions for zoomed-out views would also be needed (the tool and
`TileMapLayer` only make and use one full-resolution level).

## Radio

Stations come from [radio-browser.info](https://www.radio-browser.info), a free community directory of internet
radio. The browser calls it directly (it sends CORS headers); nothing goes through the Python app, so the screen
needs internet access for the radio.

- **Media screen:** with no country chosen yet it opens on the **country list** (searchable). Pick a country to see
  its **stations, most voted first**, in pages of 30 (radio-browser's `offset`/`limit`) with first / previous / next /
  last buttons under the list. The page count comes from the country's station count; a short page from the API also
  ends the list, in case that count is a little off. Previous/next station plays through the page the station was
  picked from. **‹ Countries** goes back to the list. The country and the selected station are
  remembered (`fi.radio` in localStorage), so the next visit opens straight on that country's stations and the
  station can be played again right away, even from the mini player in the vehicle panel. The layout follows the
  screen's own width (a container query, not the window's): from 38rem (608 px of content) now playing is a tall
  column beside the lists; below that it is one compact row above them (the volume is left to the dock). So in split
  view it sits on top up to a window about 1820 px wide (side by side at 1920 px), and full over the map it only
  stacks on windows narrower than about 1045 px. The lists keep at least 256 px of height, so on phones the screen
  scrolls instead of hiding them.
- **Playback** uses the station's `url_resolved` stream URL from the API in an `<audio>` element. Previous/next step
  through the list the station was picked from. Some streams (HLS on some browsers, or `http://` streams when the
  app itself is served over `https://`) may not play; the player then shows an error toast.
- Mirrors are discovered at runtime from `all.api.radio-browser.info`; a fallback list lives in
  `config/radioBrowser.ts` and is tried after the discovered ones (mirror names change over time). Requests go to `api/radioBrowser.ts`, mapping
  and validation to `lib/radio/radioBrowser.ts`.

The `RadioEngine` is mounted at the app root, so opening or closing screens never stops playback. It still supports
`kind: "embed"` stations (hidden iframe) for custom sources.

**On the host PC:** with Settings → Features → **Play radio on the host PC** on, `RadioEngine` leaves its `<audio>`
idle and `features/radio/hooks/useHostRadio.ts` sends the radio store's wanted state to the host instead
(`{"type":"radio","url","volume","muted"}` through `telemetryStore.sendToHost`; `url: null` stops). The UI is
unchanged: the mini player, Media screen and dock volume still only talk to `radioStore`. The host reports its player
(`{"type":"radio","status","url"}`, kept in `telemetryStore.hostRadio`), which drives the store's loading / playing /
error status. Rules (`features/radio/lib/hostRadio.ts`, + tests):

- Play, pause and station changes are sent at once; volume drags at most every 150 ms (the last value always arrives).
- A freshly connected (or reloaded) screen never sends a stop first, so it can't silence what the host already plays.
  If the host's first report says it plays this screen's selected station, the screen shows it as playing.
- Reports for another station, and `idle` reports, are ignored, so a pause on one screen doesn't pause the others.
- Turning the setting off stops the host if this screen had started it, and playback moves back to this device.
- Only direct streams can play on the host (embeds can't), and a host without audio (`--headless`) answers with an error
  toast.

## Car names and records

The host app keeps a car database (see [host.md](host.md#car-database)). `useCarQuery(ordinal)` (`hooks/queries`) reads
`GET /api/cars/{ordinal}` through `getCar` in `api/cars.ts`; types are in `types/cars.ts`. `CarInfo.toggle`
(`"convertible"`, `"track"`, `"drift"` or `null`) comes from the host's bundled car feature list and drives the gear rail's
convertible / track / drift mode button.

Records are kept per car ordinal and rating (PI): `CarInfo.stats` has one row per rating. They are owned by the web
app: it decides what counts as a record and saves it with `useSaveCarStatsMutation` (`saveCarStats`,
`PUT /api/cars/{ordinal}/stats/{rating}`). The host stores the values exactly as sent and the mutation puts the stored
row into the car's query, so what the screen shows is what is in the database. The host does not record anything from
telemetry on its own.

- The vehicle panel shows the car's name, or "Car #1234" while loading, for cars the list doesn't know, or when the
  host is older than this feature.
- The **Dragy** screen (above) sets the records and shows them, per rating.
- The **Car stats** screen (above) lists every car's records with filters, sorting and paging done by the host.
