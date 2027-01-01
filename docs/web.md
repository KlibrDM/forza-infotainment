# Web app (infotainment screen)

The infotainment screen is a React app in `web/`. It reads live telemetry over the host app's WebSocket and is served,
once built, by the host app (`web/dist`). For how it fits with the host, see [architecture.md](architecture.md); for the
host's API and WebSocket messages, see [host.md](host.md). To set up a dev environment, see
[CONTRIBUTING.md](../CONTRIBUTING.md).

**Stack:** React 19 · Vite · TypeScript · Tailwind CSS v4 · shadcn/ui (Radix) · Zustand · TanStack Query · dayjs ·
Leaflet (react-leaflet) · uPlot (Live chart) · react-router (cluster pages) · sonner · lucide-react · vitest.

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

**Units (Settings → Display):** speed and distance (`speedUnit`: km/h, mph), temperature (`tempUnit`: °C, °F), power
(`powerUnit`: hp, the default, kW or PS), torque (`torqueUnit`: Nm, lb-ft, kgf·m) and boost (`boostUnit`: psi, bar,
kPa); power, torque and boost were added in `fi.settings` v6. The host sends `powerKw`, `torqueNm` and `boostPsi`;
the screen converts them with `powerFromKw` / `torqueFromNm` / `boostFromPsi` in `lib/format.ts` (with labels and
decimals per unit). `selectUnits` (with `useShallow`) gives code that needs several of them one `Units` object.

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

**GPS navigation (Settings → Features, experimental):** `settingsStore.gpsNavigation` (`fi.settings` v7, default off,
per device). While off, the map has no expand button, no route, destination pin or distance banner shows on any map,
and `NavigationEngine` loads no road data. Turning it off ends the navigation and drops a picked destination, so
turning it on again starts clean. The card lists the known limits (bridges that look like crossroads, dirt tracks that
count as roads); see **Expanded map and GPS navigation** below.

**Map markers (Settings → Features, experimental):** `settingsStore.mapMarkers` (`fi.settings` v8, default off, per
device). While off, no marker, markers button or marker menu shows and the marker list isn't loaded. See **Map
markers** below.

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
and two views to swipe between: a top-down car and a g-force meter. The car's front wheels turn with the steering input (`features/vehicle/lib/steering.ts`; Forza only
reports the input, so the drawn lock is a display choice, not the real wheel angle). The lock shrinks smoothly with
speed, like a real car where a small input at speed is a big change of direction: ±30° standing still, 18° at
40 km/h, about 13° at 100 km/h and 10° at 200 km/h, never under 6°. The views fill the height
left in the panel without stretching, and are hidden when that is 184 px or less, e.g. on phones. On screens up to 480 px tall (phones; the `short:` variant in `index.css`) the class / PI row is
hidden and the speed readout is smaller. The radio **mini player** (station, status, previous / play-pause / next; tap
the station to open the Media screen) is pinned to the bottom of the panel.

**Vehicle panel views:** swipe left on the car for the **g-force meter** and right to go back (a mouse can drag too),
or click the dots below. The choice is remembered (`uiStore.vehicleView`). `components/VehicleViews.tsx` does the
swiping with dnd-kit; when a swipe counts is in `lib/swipe.ts` (30% of the width, or a quick flick). Vertical swipes
still scroll the panel. Only the view on screen is mounted, except while sliding, so hidden views cost nothing per
telemetry frame. To add a view, put its id in `VEHICLE_VIEW_IDS` (`lib/vehicleViews.ts`) and its component in
`VEHICLE_VIEWS` (`views.ts`); the dots follow.

The meter's dot moves the way the driver is pushed: up when braking, down when accelerating, and to the outside of a
turn (left in a right turn). The circles are 0.5, 1, 1.5 and 2 g. Above 2 g (both directions combined) the dot stays
on the outer circle, while the numbers on the four sides keep showing the real force toward that side. The math is in
`lib/gForce.ts`, from Forza's `accelerationX` / `accelerationZ` (m/s², the car's own frame).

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
altitude, distance) and **Session** (position, lap, lap and race times). Power, torque and boost show in the units
chosen in Settings → Display and never show below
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
**RPM**, **Throttle**, **Brake** and **Gear**; tapping one tracks it on the chart (Power and Torque by default). Power,
torque, boost and speed are in the units chosen in Settings → Display (`Units`); the minimum axis top of torque and
boost is converted too (`minTop(units)`), and changing a unit clears the history, which is in the old units. Power, torque and boost are clamped at 0 (`nonNegative` in `lib/format.ts`,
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
active only while `uiStore.activeScreen` is `"dragy"` and the dashboard is showing (not behind a cluster page). It reads every packet through `onTelemetryPacket`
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

**Instrument cluster** (dock, gauge icon, after Car stats) lists the instrument clusters; each opens full screen on
its own page. See [Instrument clusters](#instrument-clusters).

**Restored after a refresh:** the open dock screen, the split view choice and the vehicle panel view are remembered (`uiStore`, `fi.ui` in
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
car marker turns by the map's own angle (`--map-heading`, set on the marker in the same style update), so it always points straight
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

**Smooth on slow devices:** while following the car, the map moves on every frame, so anything that reacts to map
moves or to new packets must do almost nothing per frame. Phones and slower tablets lagged and flickered until these
were in place (measured in the browser while driving the simulator in the car view with markers and a route: per-frame
main-thread work fell from about 4.9 ms to 1.5 ms on a desktop, which slow devices multiply several times; the SVG
repaints went from every frame to every few seconds):
- **Lines** (route, trail, connectors) use `features/map/lib/lazySvgRenderer.ts`. Leaflet's own SVG renderer gives its
  SVG a new viewBox and rewrites every path on every `moveend`, which repainted the whole SVG on every frame (in the
  car view an SVG thousands of pixels across). This one redraws only when the view leaves the area it drew (the view
  plus a padding: half the view north-up, a tenth of the car view's already oversized box) or the zoom changes; in
  between, the SVG simply moves with the map. A line whose points change still redraws as usual.
- **Fewer line changes:** the trail redraws at most 4 times a second and projects each point once
  (`TrailLayer.tsx`); the dashed car-to-route connector follows the car in 2 m steps; the route itself changes 5 times
  a second (`NavigationEngine`).
- **Markers:** north-up, only the markers in and around the view (half a view beyond each edge) are on the map
  (`useInView` in `MarkerLayer.tsx`), instead of all ~500, each of which was its own element and GPU layer. In the car
  view, `CarViewOverlay` writes a marker's transform only when it changed, and its z-index only when the markers'
  order down the screen changes (writing a z-index every frame made the browser redo the stacking every frame).
- **No inherited per-frame CSS variables:** the car view's `--map-heading` is set on the car marker itself, not on
  the rotated map, which made the browser restyle every tile and line in it on every frame.
- **No per-packet renders of big trees:** `useTelemetryLink` selects whether data is fresh (a yes/no), not the time of
  the last packet, which changed with every packet and re-rendered every user of the hook, the whole map panel among
  them, on every frame. Select only what a component shows.

**Seasons** (top-left buttons on the map): **Auto** (the default) or a pinned **spring / summer / autumn / winter**
map. Auto follows the game's weekly rotation: a new season every Thursday at 14:30 UTC, in the order spring → summer →
autumn → winter → spring. The rotation is `SEASON_SCHEDULE` in `config/map.ts`, anchored on a known change (autumn
started on 2026-12-10); `lib/map/season.ts` counts whole weeks from that anchor in UTC epoch milliseconds, so year
changes, leap days and daylight saving need no special handling (tests in `season.test.ts`). In Auto, the season
showing is tinted; the button's tooltip says when the next change happens (local time).
`features/map/hooks/useMapSeason.ts` re-checks at least once a minute and wakes exactly at the change, so a device
that slept or had its clock changed catches up. All season images share the map's `id` and calibration; the choice
(`settingsStore.mapSeason`) is remembered per device. Maps without `seasonUrls` (the placeholder) hide the buttons.

**Expanded map and GPS navigation** (experimental, only with Settings → Features → GPS navigation on): the expand
button (top of the map's buttons) opens the map in full view, over the details panel and any screen (split or not),
while the gear rail and dock stay visible and usable
(`features/map/ExpandedMap.tsx`, `uiStore.mapExpanded`, not persisted). It is always north-up, pans and zooms freely
(its own limits, `MAP_CONFIG.expandedZoom`), never follows the car and doesn't touch the dashboard map's follow setting.
It closes with the X in its top-right corner, Escape, the dock's Navigation button, opening any dock screen (that
screen then shows; the dock button of the screen already open brings it back instead of closing it) or calibration.
While the dashboard map is covered by the "no data" screen, only its expand button stays above the cover, so a
destination can be picked with the game paused.
- **Picking a destination:** tap the map to drop a pin (Leaflet only reports a tap that didn't pan the map), use a
  map marker's **Navigate here** (with Map markers on, see below; it starts the navigation at once), or tap a
  landmark (`config/landmarks.ts`, in map image pixels; empty for now: entries added there show up as markers and work
  the same way). The bottom card shows the route's length by road and **Start Navigation**, which starts the
  navigation and closes the map. Closing the map any other way drops a destination that wasn't started.
- **While navigating:** the dashboard map, the expanded map and the cluster maps show the route still ahead of the car
  (driven parts disappear), with a dashed line from the car when it is off the road and from the end of the road to a
  pin dropped off it. In the car view the pin looks as it does on the north-up map (drawn over the tilted map,
  see **Markers in the car view** below). The dashboard map shows the distance left (bottom-left) with a button to end the navigation.
  Leaving the route for 2 s (35 m sideways) finds a new route from where the car is; arriving within 30 m of the
  route's end ends the navigation with a toast. The destination is remembered across reloads (`navigationStore`,
  `fi.navigation`).
- **Engine:** the headless `features/navigation/NavigationEngine.tsx` (mounted in `App.tsx`) finds and tracks the
  route for the destination being picked or navigated to, at most every 200 ms of telemetry, and publishes the part
  ahead to `navigationStore`. It needs a calibrated map and the car's position (`isRaceOn`); a route found keeps
  showing while the game is paused.
- **Road network:** `public/maps/roads.json` (`MAP_CONFIG.roadsUrl`), the polylines of the road lines drawn on the
  map tiles in the map's pixels, made by `tools/make_road_network.py` (delta-encoded, half-pixel steps, about 230 KB).
  It is loaded and turned into a graph (`useRoadGraphQuery`, about 60 ms) the first time a destination is set.
- **Routing** (`lib/navigation/`, pure, with tests): `roadGraph.ts` builds the graph and `findRoute.ts` runs A* from
  the road point nearest the car to the road point nearest the destination (a few ms across the whole map).
  The road data doesn't join up cleanly: a road that meets another usually stops a few pixels short of it (or just
  past it). So every road end is joined to each road within 12 px (about 32 m) at its closest point, and ends that are
  still dead ends join the nearest road within 24 px; the player is assumed to drive across such gaps. A gap costs
  1.5 × its length, so real road wins where there is a choice. With these rules the whole network is one connected
  graph.
- **Junctions vs bridges:** where two lines cross away from their ends, the data (2D lines only, no height or road
  type) can't say whether the roads meet or one passes over the other. A sample of these crossings on the map showed
  overpasses (expressways, interchanges, elevated city roads), real at-grade crossings, and about a third that are one
  road drawn as two overlapping lines weaving across each other. So:
  - near a road's end (within 12 px): a junction whose road end overshoots, free to use;
  - one road drawn twice (the two lines stay within 5 px of each other for most of 40 px either side): free to use.
    This covers 240 of the 820 mid-road crossings;
  - every other crossing is unknown and turning there costs an extra 150 px (about 400 m). Measured on the real
    network, routes are then at most a third longer than if all of them were junctions (95 % within 7 %), while a
    likely bridge is only used for a large saving. Never using them was much worse (5 % of routes 40 % longer, the
    worst 8.7×), so many of them are real junctions;
  - if the car leaves the route within 60 m of an unknown crossing the route turned at (a turn that wasn't there, or
    that the player skipped), the new routes to that destination avoid it (`missedCrossings` in `routeTracker.ts`,
    `avoidCrossings` in `findRoute`), so the GPS never keeps sending the player back to a bridge.
  The geometry can't do better on its own. Telling them apart for certain would need heights: the game's telemetry
  has the car's elevation (`positionY`), so driving across a crossing on each road would show whether they meet.
  `routeTracker.ts` moves the car along the route (forward only, within 600 m per update), keeps the last good
  position while the car is off the route, and decides when to reroute and when the car has arrived; a car that starts
  off the road is not "off the route" while it heads for the route's start.

**Map markers** (experimental, only with Settings → Features → Map markers on): places from the community map at
fh6hub (races, PR stunts, barn finds, houses, landmarks, ...) on the dashboard map, north-up and car view, and on
the expanded map. Not on the instrument clusters' maps.
- **Data:** `public/maps/markers.json` (`MARKERS_URL` in `config/markers.ts`), made from fh6hub's marker list with a
  local conversion script (kept outside the repository, with the source data). Seasonal markers (any `markerType`
  with "seasonal" in it) are left out: they change with each season, so a fixed list would show stale ones. Photo
  challenges and treasure chests are left out too. A few hand-made markers that the list lacks (such as the Drift
  Attack track) are merged in from a small extra list, placed approximately on the same image; their `percentX` /
  `percentY` are worked out from that image's size. Each marker has a UUID `id` (derived from fh6hub's id, so it stays
  the same when the data is converted again), `name`, `category`, `markerType`,
  `markerLabel`, `layer`, `notes`, and its spot on fh6hub's own map image: `mapX` / `mapY` in that image's pixels and
  `percentX` / `percentY`. The file's header has that image's size (`image`) and `toWorld`, the affine from its pixels
  to Forza world X / Z, fitted from the hundreds of markers fh6hub also lists with world positions (it fits to
  within a millimetre). So markers go map → world → this map through the active calibration, exactly like the car,
  and line up with where the car is in the game (`lib/markers/markers.ts`, pure, with tests; nothing shows until the
  map is calibrated).
- **Markers** (`features/markers/components/MarkerLayer.tsx`, `MarkerBadge.tsx` for the menu and popup): one Leaflet
  marker each (only those near the view), a 30 px white square with rounded corners inside a 44 px touch target, below
  the car and the GPS pin. It holds the type's icon: a 48 px PNG with its own white background
  (`public/maps/marker-icons/<markerType>.png`, the style's `image`), or, for a type without one, its lucide icon in the
  type's colour (`MARKER_STYLES` in `config/markers.ts`; every type has its own icon and colour, and a type missing
  there shows a grey pin). The lucide icons are SVG symbols drawn once per map and referenced with `<use>`, so the HTML
  stays small. leaflet.css gives marker-pane images `width: auto` outside any CSS layer, so an unlayered rule in
  `index.css` makes the PNGs fill their square. In the car view they look as on the north-up map (see below).
- **Markers in the car view** (`features/map/components/CarViewOverlay.tsx`; map markers and the GPS pin): the car
  view turns the map by -heading and tilts it back 45° in perspective, which would lay markers flat on the road and
  shrink them with distance. So they aren't drawn in the tilted map at all: they are drawn flat over it, in the car
  view's untilted frame, at the screen spot where the map shows their point, and look exactly as on the north-up map.
  `CarCentricFrame` gives the map a `CarViewContext` (`features/map/lib/carViewContext.ts`: the frame, the map's
  current turn and the frame's size) and calls its subscribers after each turn of the map, once the map has followed
  the car. `CarViewOverlay` then works out each item's screen spot with `projectToCarView`
  (`features/map/lib/carView.ts`, pure, with tests: the same turn, tilt and perspective as the frame's CSS, from the
  map's centre and zoom), keeps only the items on screen in the DOM (about ten markers), and moves each with one
  `transform`; React only renders when items come into or leave view. Measured in the browser, it lines up with the
  map to within a couple of pixels.
  Drawing them inside the tilted map instead (an earlier version stood them up in 3D, following CSS variables set
  every frame) made the browser restyle all ~500 markers, with their SVG `<use>` copies, on every frame: about 10 fps
  while driving, against 80+ now.
- **Popup:** a tap on a marker shows its `markerLabel` (the type, e.g. "Speed Trap") as the title and its `notes` below;
  a tap on the map, its X or the marker again closes it. On a flat map it sits above the marker (a zero-size marker
  holding a React portal, not a Leaflet popup, which would turn with the car view). In the car view a card far up the
  tilted road would be too small to read, so it shows at the top of the map's untilted frame (`CarViewContext`) and the
  marker is highlighted. That frame is its own stacking context (its perspective), under the season buttons and the
  map's buttons, so the card sits where they aren't (fixed offsets in `MarkerPopup`; keep them in step if those buttons
  move or change size): at the top centre, between them, from 1536 px wide (Tailwind's 2xl) with no dock screen open and
  the marker menu closed; otherwise below the season buttons and left of the map's buttons (and of the marker menu, when
  it is open), narrowing on small screens. On the expanded map a tap on a marker doesn't drop a GPS pin.
- **GPS destination** (only with GPS navigation on too): the popup gets **Navigate here**, on the dashboard map
  (north-up or car view) and the expanded map. It picks the marker like a landmark (`selectLandmark`, at the marker's
  spot on this map) and starts the navigation at once, with no second tap; on the expanded map it also closes that
  map, as its Start Navigation does. The route and the distance banner with its end button then show as for any
  destination. The destination's name comes from `markerDestinationName`: the marker's
  `name`, or its `notes` when the name is only the type ("Barn Find" → "1971 Nissan Skyline 2000GT-R"), cut before
  " - " details. The card stops its clicks from reaching the map: React handles them at the portal's container, inside
  the map, so a button that removes the card would otherwise reach Leaflet as a tap on the map.
- **Marker menu** (`MarkerPanel.tsx`): the markers button (with the map's buttons, on both maps) opens a side panel
  like the calibration one, listing every type grouped by layer with its icon, colour and count, a checkbox per type
  and per layer, and Show all / Hide all. The layers come in the order of `MARKER_LAYER_ORDER` (`config/markers.ts`:
  races first, collectibles last); a layer not listed there goes at the end. Types within a layer are alphabetical. Which types are hidden is remembered (`markerStore`, `fi.map-markers`,
  kept as the hidden list so a new type in the data shows by default); mascots and XP boards (200 each) start hidden.
  The menu's open state is in `uiStore.markerMenuOpen` (not persisted); calibrating and opening or closing the
  expanded map close it.

## Instrument clusters

**Instrument cluster** (dock, gauge icon, after Car stats) is a split-view screen (`features/clusters/ClustersScreen.tsx`)
listing the clusters as cards: a preview picture and a name. Tapping one opens the cluster on its **own page**,
`/cluster/<id>` (`features/clusters/ClusterPage.tsx`), which replaces the dashboard completely: no gear rail, dock,
details panel, screens or dashboard map are rendered there (the cluster draws its own map if it has one). The page is:

- **Always dark** (it sets the `dark` class on itself), like a cluster at night, whatever the app theme.
- **A floating toolbar** (`components/ClusterToolbar.tsx`, top right, over the cluster on a dark backing; the cluster
  gets the whole page): the AUTO gearbox toggle (only with Settings →
  Features → Game controls on), radio play / pause, and close (X, or Escape). Close steps back in history when the
  dashboard opened the page, so the browser's back button doesn't return to the cluster, and replaces the page with the
  dashboard when it was opened directly (bookmark, reload). The cluster list is still open on return.
- **Fed by the root services:** `TelemetryConnection`, `RadioEngine` and `AutoGearbox` stay mounted at the app root
  across pages, so the radio keeps playing, the auto gearbox keeps shifting and a GPS route keeps up (the cluster
  maps show it). `DragyTracker` only runs on the
  dashboard (`useMatch("/")`), so nothing is timed behind a cluster.
- **Any screen shape:** clusters must fit desktops, tablets and phones, portrait included, so the landscape overlay
  (phones in portrait) is only shown on the dashboard.

**Routing:** react-router (declarative `BrowserRouter` in `app/App.tsx`, paths in `app/routes.ts`). The host's static
handler already serves `index.html` for any path without a file extension, and Vite's dev server does the same, so
`/cluster/<id>` survives a reload. An unknown cluster id or path goes to the dashboard.

### Analog & digital navigation

`features/clusters/designs/analogDigital/`: a big rev counter (left) and speedometer (right) with the live map between them,
their discs drawn over the map so it gets rounded cut-outs; a small coolant arc round the lower left of the rev counter
and a fuel arc round the lower right of the speedometer. Over the map, a bar with the car's class and PI, the radio
station and whether data is coming in; under it, the clock (telemetry's `distanceTraveled` didn't
give a usable trip distance in the game, so the cluster doesn't show one). The rev counter shows the gear in a box under the hub (`D3` while the auto gearbox drives), the speedometer a digital speed.

- **Rev counter:** 0 to the car's maximum rpm rounded up to 1000 (`rpmDialMax`), labels in thousands, red zone from
  90 % of the maximum (`redlineRpm`). The maximum is kept while paused (paused packets are zeroed).
- **Speedometer:** in the user's unit; the end of scale depends on the car's PI (`SPEED_DIAL_MAX`): 240 km/h (160 mph)
  up to PI 500, 320 km/h (200 mph) up to 700, 360 km/h (220 mph) up to 800, 440 km/h (280 mph) up to 900 and
  480 km/h (300 mph) above. `labelStep` keeps at most 13 steps between labels (320 km/h is labelled every 40); when no
  step divides the scale it ends on an unlabelled minor tick (e.g. 380: labels every 40 up to 360).
- **Coolant and fuel arcs** (`SideGauges.tsx`): about 45° each, mirrored either side, with their labels and icon
  inside the arc (between it and the dial). Ticks are lit from the bottom up to the reading; the 50 / 90 / 130 and
  ½ / full marks are long.
- **Coolant:** Forza's Data Out has no coolant temperature, so the gauge sits at a normal 90 °C (`COOLANT_TEMP_C`);
  the top ticks (125 °C and up) are orange.
- **Fuel:** `fuel` from telemetry (0..1). The reserve ticks (below 10 %, `FUEL_RESERVE`) and the R are red, and every
  lit tick turns red while in reserve.
- **Map:** `ClusterMap`, the same map as the dashboard with the user's settings (north-up or car view, trail,
  season), always following the car and not draggable (`MapView` with `displayOnly`).
- **Layouts** (`layout.ts`): landscape (1980 × 780 design units) from a width / height ratio of 1; below that a
  portrait layout with the map on top and the dials side by side underneath, cutting into its bottom edge. The
  portrait map grows with the screen's height.

### Retro

`features/clusters/designs/retro/`: a speedometer (left)
and rev counter (right) printed white in near-black round wells with grey outlines (`GaugeWell`) on a dark grey face, cream needles, and small
round coolant (left) and fuel (right) gauges low in the outer corners, their scales spread evenly over the top
(`SIDE_SWEEP`, ±62°). No map.

- **Speedometer:** the same PI-based scale as the Analog & digital navigation cluster (`useSpeedScale`), numbered from the first step (no
  0). Its LCD window shows the gear (where an odometer would be; see the
  Analog & digital navigation notes on `distanceTraveled`).
- **Rev counter:** numbers in hundreds ("1/min x 100", so 30 = 3000 rpm), the red zone (`redlineRpm`) as a comb of
  red bars outside the scale. Its LCD window shows the clock.
- **Coolant:** 50 to 130 °C, hatched below 60 °C, numbered at 70 and 110, red from 120 °C; reads a fixed 90 °C (see
  above).
- **Fuel:** numbered ½ and 1/1, a hatched red reserve below `FUEL_RESERVE`.
- **Lettering:** a condensed DIN-style face where the system has one (Bahnschrift on Windows), else the system sans.
- **Layouts** (`layout.ts`): landscape (2000 × 860) from a width / height ratio of 1, the dials side by side; below that
  portrait (1000 × 1940), the dials stacked with the small gauges side by side under them.

### Chrome ring gauges

`features/clusters/designs/chromeRingGauges/`: a rev counter
(left) and speedometer (right) with white print on black faces in polished chrome rings (`ChromeDial`), a small oil
pressure dial raised between them, and fuel (left) and coolant (right) dials tucked behind their outer lower edges. A
small window between the big dials shows the gear (where an odometer would be). The dark grey background fills the
whole page. No map.

- **Big dials** (`MAIN_SWEEP`): 0 at the bottom (the needle hangs down at rest), clockwise round the left and over the
  top to just below 3 o'clock. The rev counter is numbered in thousands ("x1000r/min") with the red zone
  (`redlineRpm`) as a solid red band behind the ticks. The speedometer has a single scale in the user's unit (the
  PI-based scale of the other clusters).
- **Oil pressure:** L to H over the top. Forza sends no oil pressure, so `useOilPressure` simulates it from the revs
  (`oilPressureFraction`): rising from 0 to a quarter at the car's idle speed (`engineIdleRpm`, 800 rpm if unknown),
  then linearly to three quarters at 3500 rpm, where it stays. It drops to 0 in menus and while paused.
- **Fuel:** 0 at the bottom, up the left side to 1, with a red reserve below `FUEL_RESERVE`.
- **Coolant:** C at the bottom, up the right side to H (red from 120 °C); reads a fixed 90 °C, mid-scale.
- **Layouts** (`layout.ts`): landscape (2000 × 900) from a width / height ratio of 1, the dials side by side;
  below that portrait (1000 × 2040), the big dials stacked with the gear window between and the three small dials in
  a row underneath.

### Ultra-modern digital

`features/clusters/designs/ultraModernDigital/`: everything drawn in
light on black. A speedometer (left) and rev counter (right) are **open dials** whose outline was traced from a reference photo
(`shape.ts`; the rev counter is the speedometer's mirror image, and its own outline matched within
a few pixels): a flat bottom, a tight lower outer corner, a long rounded upper corner and a gently rising top, both
straight runs reaching out towards the live map between the dials. The map fades out on every edge, softly (a CSS mask of
two eased gradients, `mask-composite: intersect`), over about 28 % of its height at the top and bottom and
36 % of its width at the sides.

- **Geometry:** the outline is a smooth path (`lib/outline.ts`, a Catmull-Rom spline through the traced points) in
  units of the dial's `r` (about half its height). Values are placed by arc length along it, from the zero on the
  bottom (`SCALE_START`) to the end of scale on the top (`SCALE_END`); depths are offsets along its normal, so the
  tick zone, the red band and the second strand of the outline follow the shape.
- **Scales** (`OpenScale`, memoised), from the outline inwards: a near-black tick zone with a grey sheen along the
  outline; long ticks (0.24 r) that **lean towards the map** instead of pointing at a centre (the outline's normal plus
  0.8 sideways, as measured); the numbers touching the tick ends; and the **red band** just past the tick ends, under
  the numbers: solid red (brighter in its outer half), then three rows of shrinking halftone dots, then the mauve-grey
  face, darker round the digital readout. The band runs from the 0 to 88 % of the scale, narrowing to a thin line
  at both ends: gradually over the first 30 % of the scale towards the 0, and over the last 16 % at the top (eased in
  and out, so the edges don't kink).
  Edges that deep would fold over themselves at the outline's tight corners, so they follow the outline smoothed over
  1.5 × their depth (`smoothedAt` / the `smoothing` argument of `outlinePoints`), which also gives the band a
  rounder shape. The face fades out towards the map. The rev counter's outline, ticks and numbers
  turn orange one label step before the red zone (`redlineRpm`) and red in it. The speed scale is the PI-based one of
  the other clusters (numbers smaller for three-digit scales).
- **Needles** (`OpenNeedle`): a short white bar from the outline inwards, leaning like the ticks, with a red halo,
  trailing a red glow back down the tick zone (stepped slices under a blur, cut along the ticks' lean by
  `leaningBandPoints` so the glow's leading edge stays parallel to the needle), instead of a needle from the centre.
- **Readouts:** the speed and the revs (thousands, one decimal) in large digits inside each dial, reaching 0.05 r
  past its centre towards the map (`READOUT_EDGE`), with the unit on the map side of the speed and before the revs,
  over a fading line; the radio station under the revs, lined up with their unit (top left of the map in portrait).
- **Fuel and coolant** (`SideGauges.tsx`): curved tubes round the dials' lower outer corners (also traced, `SIDE`), a
  white rim lit pale from the lower end up to the reading, with a red reserve (fuel), a blue cold end as long as the
  reserve and a red hot zone (coolant), `0 ½ 1` and `C H` marks
  inside the curve and an icon by the outer end. Coolant reads a fixed 90 °C (see above).
- **Footer:** the clock under the speedometer; the class and PI (in the drive mode's orange) and the gear under the
  rev counter.
- **Layouts** (`layout.ts`): landscape (2000 × 820) from a width / height ratio of 1, the map's box reaching a
  little past the dials' top and bottom lines, so that after its fade the visible map sits between them; below that portrait (1000 wide, growing with
  the screen's height), the map on top fading into the dials side by side underneath.

### Writing a cluster

Clusters are meant to be mostly visual: read the car through the kit's hooks and draw with its components, rather than
reading `telemetryStore` and converting units yourself.

1. Add a folder `features/clusters/designs/<name>/` with a component that fills its parent (the whole page;
   the toolbar floats over its top-right corner, so keep that corner free of anything important). Keep any geometry in a `layout.ts` next to it.
2. Register it in `features/clusters/registry.ts`: `id` (the URL; never change it once shipped), `name`, a one-sentence
   `description`, and the lazily imported `component`.
3. Optionally add a screenshot (2:1, e.g. 480×240 PNG) as `web/public/clusters/<id>.png` and set `preview: "/clusters/<id>.png"`;
   until then the picker shows a placeholder.
4. Check it at desktop, landscape tablet, phone landscape and phone portrait sizes, with `tools/simulate_forza.py`.

**The kit** (`features/clusters/`):

| Piece | What it gives you |
| --- | --- |
| `hooks/useClusterReadings.ts` | `useSpeed` / `useSpeedScale` (speed in the user's unit, end of scale by PI, label step), `useRpm` / `useRpmScale` (rpm, scale fitted to the car, red zone), `useGear` (with `D` for the auto gearbox; neutral only after 300 ms, like the gear rail, via `useDisplayedGear`), `useFuel`, `useCoolantTemp`, `useOilPressure` (simulated from rpm), `useCarBadge` (class, PI, badge colour). Each selects only what it needs. |
| `components/ClusterStage.tsx` | `ClusterStage`: a fixed-aspect drawing area in design units that fits any screen (like `object-fit: contain`). `StageSvg`: an SVG layer with the stage's viewBox. `StageBox`: an HTML box placed in design units. Children layer in order. |
| `lib/stage.ts` | `su(n)`: a CSS length of `n` design units (the registered `--stage-u` property), for HTML inside the stage. |
| `components/Dial.tsx` | `DialScale` (memoised ticks, numbers, coloured zones), `DialNeedle`, `DialHub`, `DialBezel` (an opaque disc, e.g. to cut into a map). |
| `components/ArcGauge.tsx` | A small arc gauge (fuel, temperature) in cluster style: a row of ticks lit up to the value (thick, glowing), the rest thin and dim, long major ticks, coloured zones (reserve, hot), labels inside or outside, an alert colour. |
| `components/ClusterMap.tsx` | The live map for a cluster, with a small "no data" notice. |
| `lib/gauge.ts` | Pure geometry: `polar`, `valueAngle`, `arcPath`, `buildTicks`, `roundedRectPath`, `polylinePath`. Angles are clock-like: 0° up, clockwise. |
| `lib/outline.ts` | Free-form outlines for scales that aren't round: `smoothPath` (a spline through traced points), `buildOutline` (arc lengths and normals), `outlineAt`, `smoothedAt`, `lengthsBetween`, `outlinePoints` (parallel curves, fixed or varying offset, optionally from the smoothed outline so deep curves don't fold), `nearestLength`. Tested in `lib/outline.test.ts`. |
| `lib/scales.ts` | Pure scale rules: `speedDialMax`, `labelStep`, `rpmDialMax`, `redlineRpm`, `oilPressureFraction`, `gearLabel`, constants. Tested in `lib/clusters.test.ts`. |

**Performance:** readings update once per animation frame. Give each needle or readout its own small component that
calls one hook, and draw scales from the `use…Scale` hooks, which change only with the car; `DialScale` is memoised,
so keep its object and function props stable (module constants or `useMemo`). Don't put CSS transitions on needles:
restarted every frame they flicker on slow devices (as the car marker did).

## Project structure

```
web/src/
  app/                 App root and routes (dashboard, cluster pages), providers (Query, Tooltip, Toaster, theme),
                       error boundary
  api/                 HTTP functions (fetch wrapper, server status, radio-browser.info, cars, the map's road file,
                       map markers)
  hooks/
    queries/           TanStack Query hooks + query-key factory (one hook per file)
    useClock, useWakeLock, useFullscreen, useMediaQuery, useElementHeight, useElementSize
  stores/              Zustand stores
    telemetryStore     live data from the WebSocket (packet, status, trail)
    settingsStore      persisted user preferences
    uiStore            active screen, map mode, split view, expanded map, marker menu (screen + split persisted)
    navigationStore    GPS destination being picked / navigated to, route ahead (navigated destination persisted)
    markerStore        map marker types hidden in the marker menu (persisted)
    radioStore         country, station, play intent, volume (persisted)
    gearboxStore       drive mode, auto gearbox on/off (persisted)
    keybindsStore      keys for shift up / down and convertible (persisted)
    mapCalibrationStore  per-map calibration points (persisted)
    liveChartStore     Live chart values, time frame and update rate (persisted)
  lib/
    telemetry/         framework-agnostic WebSocket client (reconnect, ping)
    map/calibration.ts world→image transform math (+ tests)
    map/season.ts      weekly season rotation: season at a time, next change (+ tests)
    navigation/        road file decoding, road graph with gap bridging, A* routes, route progress (+ tests)
    markers/           markers file decoding, marker world position, type list, destination name (+ tests)
    radio/             radio-browser.info response mapping and country search (+ tests)
    format.ts          units, lap times (dayjs)
  config/              env/endpoints, map images + season rotation + road file, landmarks, map marker styles,
                       radio-browser.info mirrors, default keybinds
  components/
    ui/                shadcn/ui primitives (add more: npx shadcn@latest add <name>)
    layout/            InfotainmentShell, GearRail, Dock
  features/
    telemetry/         TelemetryConnection (WebSocket → store), link status hook
    vehicle/           details panel and its widgets (speed, car identity, swipeable views: steering car diagram and
                       g-force meter), convertible / track / drift mode button (gear rail)
    gearbox/           AutoGearbox (headless), drive mode selector, AUTO toggle, drag gear selector,
                       shift rules and gear-change sequencing (+ tests)
    stats/             Live stats screen (grouped telemetry statistics)
    liveChart/         Live chart screen: uPlot chart, metric cards, sampling, axis ranges (+ tests)
    dragy/             Dragy timer: DragyTracker (headless), screen, run timing and record rules (+ tests)
    carStats/          Car stats screen: current car's records, filterable / sortable / paged records table
    clusters/          Instrument cluster picker (screen), cluster page, the cluster kit (reading hooks, stage, dials,
                       gauges, map; + tests) and the clusters themselves (designs/)
    map/               Leaflet map, car marker, trail, follow, calibration UI, expanded map
    navigation/        NavigationEngine (headless GPS), route layer, destination picker, navigation card and banner
    markers/           map marker layer and popup, marker menu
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
5. Optional, for GPS navigation: make a road file from road polylines in the map's pixels
   (`python tools/make_road_network.py roads-pixels.json web/public/maps/roads-<id>.json --map-id <id>`) and set
   `roadsUrl`. The file is tagged with the map id and ignored for any other map. Without it, the expanded map still
   opens but says road data isn't available.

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
