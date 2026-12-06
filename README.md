# Forza Infotainment

An external infotainment dashboard for **Forza Horizon 6**, driven by the game's UDP **Data Out** telemetry.
Open it on a tablet, phone or second monitor: live car details, a calibratable map with your car's position,
and an internet radio player (stations from [radio-browser.info](https://www.radio-browser.info), needs internet), in a
car-style infotainment layout.

> Unofficial fan project. Not affiliated with or endorsed by Microsoft, Xbox Game Studios or Playground Games.
> "Forza" and "Forza Horizon" are trademarks of Microsoft Corporation.

The repository has two parts:

- **`forza_infotainment/`**: Python host app (desktop control panel + UDP listener + web/WebSocket server).
- **`web/`**: React infotainment screen. See [web/README.md](web/README.md).

The Python app:

- **Listens for Data Out UDP packets** from the game and decodes them.
- **Serves the React dashboard** from `web/` over HTTP, reachable from any device on your network.
- **Pushes live telemetry over a WebSocket** (`/ws`) to every open dashboard.
- **Relays key presses** requested by the dashboard (its auto gearbox, gear selector and convertible / track / drift
  button, once turned on in the dashboard's Settings → Features; Windows only).
- **Plays the radio on this PC** when a dashboard asks for it (Settings → Features → Play radio on the host PC), so a
  phone or tablet can pick the station and volume while the music comes out of the PC's speakers. Needs the desktop
  app (not `--headless`).
- Has a **desktop control panel** (Qt) with sections for game setup, the web server and logs.

```
Forza Horizon 6 ──UDP──▶ TelemetryListener ──▶ TelemetryHub ──WebSocket──▶ React dashboard(s)
                                                    ▲
                                  WebServer (aiohttp) serves web/dist + /ws + /api/status
```

## Quick start

Requires Python 3.10+ and Node.js (to build the web app).

**Windows, easiest:** double-click `launch.bat`. On first run it creates `.venv`, installs the Python
dependencies and builds the web app, then opens the desktop app. `launch.bat --headless` runs without the window;
any other arguments are passed to the app.

**Manual setup:**

```bash
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
```

```bash
cd web && npm install && npm run build
```

```bash
.venv\Scripts\python -m forza_infotainment
```

The desktop app opens on **Quick Start**: the game's Data Out values with a button to start the telemetry
listener, and the dashboard addresses (this PC and, for a phone or tablet, the network address) with a button to
open it. **Game Setup**, **Web Server** and **Logs** have the details.

> **pip fails with `CERTIFICATE_VERIFY_FAILED`?** Your network inspects TLS (antivirus, corporate proxy).
> Add `--use-feature=truststore` to the `pip install` command so pip uses the Windows certificate store.

### Headless mode

No window; useful on a spare PC or a server:

```bash
.venv\Scripts\python -m forza_infotainment --headless --udp-port 5300 --http-port 8080
```

Run `--help` for every option (`--packet-format`, `--web-root`, `--config`, `--log-level`, ...).

Headless mode can't play the radio on the host PC (that uses Qt Multimedia, which needs the desktop app); dashboards
then show a warning under Settings → Features → Play radio on the host PC.

## Forza Horizon 6 settings

In the game, go to **Settings → HUD and Gameplay**, scroll to the bottom, then set:

| Setting                 | Value                                                                  |
| ----------------------- | ---------------------------------------------------------------------- |
| Data Out                | On                                                                     |
| Data Out IP Address     | `127.0.0.1` if the game is on this PC, otherwise this PC's LAN address |
| Data Out IP Port        | The UDP port shown in the app (default `5300`)                         |

The app's **Game Setup** section shows these values with copy buttons.

### Auto gearbox

The dashboard's **AUTO** button (top of the gear rail) shifts for you: it watches the telemetry and asks this app to
press the game's shift keys, which the app simulates on this PC. To use it:

- Turn on **Settings → Features → Game controls** in the dashboard (off by default). Until then the AUTO button, the
  drive modes (Comfort / Dynamic / Sport), the convertible / track / drift button and dragging the gear knob are hidden
  or locked, and the dashboard sends no key
  presses at all.
- Set the game's transmission to **Manual**, so the game doesn't shift on its own.
- Match the dashboard's keybinds to the game's: defaults **E** (shift up) and **Q** (shift down). Change them in the
  dashboard under **Settings → Keybinds** (letters and digits only).
- Run the host app on the same Windows PC as the game, with the game window focused. Simulated keys go to whichever
  window has focus. If the game runs as administrator, run the host app as administrator too, or Windows blocks the
  key presses.

Any device that can reach the dashboard can ask for a key press, so the app only relays single letters and digits
(never Enter, modifiers or other control keys).

### Radio on the host PC

By default the radio plays on the device showing the dashboard. Turn on **Settings → Features → Play radio on the host
PC** on a phone or tablet to hear it from this PC instead: the dashboard keeps the station list, play / pause,
previous / next and volume, and the app plays the stream with Qt Multimedia (FFmpeg; `PySide6-Addons`). The setting is
per device. The music keeps playing if the dashboard disconnects (screen off, page closed); a dashboard that reconnects
or reloads shows the station as playing again if it is the one it had selected. Turning the setting off stops the host
player if that dashboard had started it.

Any device that can reach the dashboard can ask the app to play a stream, so only `http`/`https` URLs are accepted
(never `file:` or other schemes).

### Microsoft Store / Game Pass on the same PC

Store apps are blocked from sending to `localhost`. Add a loopback exemption once in an **admin** PowerShell:

```powershell
Get-AppxPackage *Forza* | Select-Object Name, PackageFamilyName
```

```powershell
CheckNetIsolation LoopbackExempt -a -n="<PackageFamilyName from above>"
```

### Firewall

On first run Windows asks whether to allow Python on the network. Allow it on **Private** networks, otherwise
phones/tablets can't open the dashboard and an Xbox can't send telemetry. Your network profile must also be Private.

## Web app integration

Once the server is running, the dashboard is at `http://localhost:8080/` and at `http://<lan-ip>:8080/` from other devices.
The server serves `web/dist` (Vite's build output), with a fallback to `index.html` for client-side routes.
If no build exists it serves a page explaining how to build one.

Connect from React to the same host and port:

```ts
const ws = new WebSocket(`ws://${location.host}/ws`);
ws.onmessage = (e) => {
  const msg = JSON.parse(e.data);
  if (msg.type === "telemetry") render(msg.data);
};
```

When developing with `npm run dev` (Vite on port 5173), Vite proxies `/ws` and `/api` to the Python app on
port 8080, so the same same-origin URLs work in development.

The WebSocket only accepts browser connections whose page origin matches the server it connects to
(the served dashboard, or the Vite dev proxy). This stops other web pages from reading the telemetry
stream. Non-browser clients send no `Origin` header and are not affected. Anyone on the LAN can still
open the dashboard itself; that is by design.

### Messages (server → client, JSON)

| type        | payload                                                                        |
| ----------- | ------------------------------------------------------------------------------ |
| `hello`     | `{version, status}`, sent once on connect                                      |
| `telemetry` | `{seq, data}`: one decoded packet, max 60/s by default (`ws_max_rate_hz`)       |
| `status`    | `{status}`: listener started/stopped, or the stream started/stopped flowing     |
| `radio`     | `{status, url}`: host radio player state (`idle`, `loading`, `playing`, `error`); sent after `hello` and on change |
| `pong`      | reply to a client `{"type":"ping"}`                                            |

### Messages (client → server, JSON)

| type       | payload                                                                                |
| ---------- | -------------------------------------------------------------------------------------- |
| `ping`     | keep-alive, answered with `pong`                                                       |
| `keyPress` | `{key}`: press and release one key (`a`-`z`, `0`-`9`); ignored while that key is held |
| `radio`    | `{url, volume, muted}`: play `url` (`http`/`https`) on the host, or stop with `url: null`; `volume` 0-1 |

`status.input.keyRelay` is `true` when the host can simulate key presses (Windows). `status.audio.hostRadio` is `true`
when the host can play the radio (the desktop app).

Every client message is logged at `INFO` (Logs page and log file), as one escaped line capped at 200 characters.
The web app pings every 15 s, so expect one `ping` line per connected screen at that rate.

`data` contains every raw Forza field in camelCase (`currentEngineRpm`, `speed` in m/s, `tireTempFrontLeft`
in °F, `accel` 0-255, ...) plus a `derived` block with dashboard-ready values: `speedKmh`, `speedMph`,
`gear` (`"R"`, `"N"`, `"1"`...), `rpmRatio`, `throttle`/`brake`/`clutch` (0-1), `steer` (-1..1),
`powerKw`, `powerHp`, `tireTempC`, `carClass`, `drivetrain`. `carClass` comes from the PI using the FH6 classes (D up
to 400, C 401-500, B 501-600, A 601-700, S1 701-800, S2 801-900, R 901-998, X 999); only when the PI is 0 (paused) it
falls back to the game's class number.

`GET /api/status` returns the same status object as the WebSocket (listener state, port, LAN URLs).

Car database endpoints (same origin only, like the rest of the API; `503` if the database could not be opened):

| Endpoint                                 | Returns                                                                                   |
| ---------------------------------------- | ----------------------------------------------------------------------------------------- |
| `GET /api/cars`                          | `{available, count, source, updatedAt, checkedAt, cars: [{ordinal, name, year}]}`          |
| `GET /api/cars/{ordinal}`                | `{ordinal, name, year, known, toggle, stats}`; `name` is `null` for ordinals the list doesn't know |
| `PUT /api/cars/{ordinal}/stats/{rating}` | Saves records for that car at that rating, e.g. `{"topSpeedMps": 75.2}`; returns the row   |
| `GET /api/stats`                         | `{cars: [{ordinal, name, rating, ...records, createdAt, updatedAt}]}`, most recent first  |
| `GET /api/stats/query`                   | One page of records, filtered and sorted (below): `{rows, total, page, pageSize}`        |
| `GET /api/stats/cars`                    | Cars that have records, by name: `{cars: [{ordinal, name, ratings}]}`                     |

`GET /api/stats/query` takes these query parameters (all optional; anything invalid is a `400`):
`classes` (comma-separated FH6 classes, e.g. `A,S1`; empty = all), `ordinal` (one car), `sort` (`rating`, `name`,
`topSpeedMps`, `zeroSixtyTime`, `zeroHundredTime`, `quarterMileTime`, `quarterMileSpeedMps` or `updatedAt`; default
`rating`), `order` (`asc` or `desc`, default `desc`), `page` (from 1; a page past the end returns the last page) and
`pageSize` (1-100, default 20). Each row is `{ordinal, name, rating, ...records, createdAt, updatedAt}`; empty
records sort last in both orders. The web app's **Car stats** screen uses it.

`toggle` says what the game's **Toggle Convertible** key does in that car: `"convertible"` (opens or closes the roof),
`"track"` (switches track mode), `"drift"` (switches drift mode; the game uses the same key for all three) or `null`
(none of these, or the car isn't listed yet). The web
app shows its toggle button in the gear rail only when it is set.

Records are kept per car **and rating**: `rating` is the car's performance index (PI, 0-1000), since upgrades change
what a car can do. `stats` is a list with one row per rating, lowest
first (empty if nothing was saved yet). Each row has `rating`, every record, and `createdAt` / `updatedAt` (ISO 8601
UTC). Each record is `null` until the web app saves it:

| Record                | Unit | Accepted range | Notes                                                     |
| --------------------- | ---- | -------------- | --------------------------------------------------------- |
| `topSpeedMps`         | m/s  | 0-200          |                                                           |
| `zeroSixtyTime`       | s    | 0.01-120       | 0-60 mph                                                  |
| `zeroHundredTime`     | s    | 0.01-240       | 0-100 mph                                                 |
| `quarterMileTime`     | s    | 0.01-600       | Must be sent together with `quarterMileSpeedMps`          |
| `quarterMileSpeedMps` | m/s  | 0-200          | Speed at the end of that quarter mile; sent with the time |

`PUT` stores the values exactly as sent (a worse value replaces a better one: the web app only sends records), keeps
records you leave out, and clears a record sent as `null`. It answers `400` for unknown records, values out of range,
an invalid rating, or a quarter mile time or speed sent alone, `415` without a JSON body, and `403` for requests from
another website.

## Car database

The host keeps a small SQLite database at `%APPDATA%\ForzaInfotainment\data.db` (no database server needed):

- **Car names.** Forza only sends a numeric car ordinal. The app ships a snapshot of the community-maintained
  [FH6 car ordinal list](https://gist.github.com/HDR/0659d1717bc61504bf83750628963f4f) by its GitHub author
  (MIT, see `forza_infotainment/data/fh6_car_ordinals.LICENSE.txt`) and imports it on startup whenever the shipped
  file changes. The list was extracted from the game files by its author; it is not an official Forza source, so a few
  cars may be missing or misnamed. Unknown cars show as "Car #1234".
- **Weekly update (optional, on by default).** Once a week the host downloads the newest list from GitHub and adds new
  cars and name fixes. Nothing about you is sent, only a generic User-Agent. Turn it off on the **Game Setup** page
  (or `car_list_auto_update` in the config), or use **Check now** there. A download that is invalid or suspiciously
  small is rejected and the current list is kept. Cars are never deleted.
- **Convertible roof, track mode and drift mode.** `forza_infotainment/data/fh6_car_features.json` lists the cars whose
  **Toggle Convertible** key does something, as `{"ordinal": "convertible" | "track" | "drift"}`. It is maintained by
  hand in this repository (only a few example cars so far). On startup the host copies it into the `car_features` table
  (schema v3; v4 drops the database constraint on the type, which `storage/car_features.py` validates) whenever the file changed since the last import, replacing what was there; an unchanged file is not
  imported again, and an invalid one is logged and ignored (the last good list is kept).
- **Your records.** While it is open, the web app's **Dragy** screen times 0-60 mph, 0-100 mph, the quarter mile and the top speed,
  decides what is a record for the car at its current rating (PI), and saves it with
  `PUT /api/cars/{ordinal}/stats/{rating}`. The host stores exactly what it receives and records nothing from telemetry
  by itself, so the screen and the database never disagree. The **Car stats** screen lists them all, with class and
  car filters, sorting and paging done in SQL (schema v2 adds an index on the rating for the class filter).
- **Logging.** Every database write is logged as a `DB write: ...` line on the desktop app's **Logs** page and in
  `app.log`: schema migrations, car list and car feature imports, bookkeeping values, and each record saved by the web app (with the
  previous value).

To refresh the shipped snapshot before a release, run `.venv\Scripts\python tools\update_car_list.py` and commit the result.

## Packet formats

| Format        | Size  | Game                                    |
| ------------- | ----- | --------------------------------------- |
| `fh_dash`     | 324 B | Forza Horizon 4 / 5 (expected for FH6)  |
| `fm2023_dash` | 331 B | Forza Motorsport (2023)                 |
| `fm7_dash`    | 311 B | Forza Motorsport 7 (Dash)               |
| `sled`        | 232 B | Forza Motorsport 7 (Sled)               |

In `auto` mode the format is picked by packet size. Any unknown packet of 324 B or more is decoded with the
Horizon layout and a warning is logged with its size. If FH6 changes the layout, add it to `FORMATS` in
`forza_infotainment/telemetry/packet.py`.

## Testing without the game

```bash
.venv\Scripts\python tools\simulate_forza.py --port 5300
```

This sends realistic 60 Hz Horizon packets to the listener. Add `--drag` for drag runs instead of cruising (stop,
launch from a standstill, top speed, brake, every 30 s; each run is a little different), to try the Dragy screen.

```bash
.venv\Scripts\python -m pip install -r requirements-dev.txt
```

```bash
.venv\Scripts\python -m pytest
```

## Map image

The repository ships a calibrated 8192×8192 map (`web/public/maps/autumn.webp`) plus a generated placeholder.
To use another image, put it in `web/public/maps/` and configure it in `web/src/config/map.ts`. See [web/public/maps/README.md](web/public/maps/README.md) and the calibration guide in
[web/README.md](web/README.md#adding-your-map).

## Configuration

Settings are stored in `%APPDATA%\ForzaInfotainment\config.json` and logs in `%APPDATA%\ForzaInfotainment\logs\`.

| Key              | Default   | Description                                         |
| ---------------- | --------- | --------------------------------------------------- |
| `udp_host`       | `0.0.0.0` | Interface the UDP listener binds to                 |
| `udp_port`       | `5300`    | Must match "Data Out IP Port" in the game           |
| `udp_autostart`  | `false`   | Start the listener when the app opens               |
| `packet_format`  | `auto`    | `auto`, `fh_dash`, `fm7_dash`, `fm2023_dash`, `sled` |
| `http_host`      | `0.0.0.0` | Interface the web server binds to                   |
| `http_port`      | `8080`    | Port for the web app and WebSocket                  |
| `ws_path`        | `/ws`     | WebSocket endpoint                                  |
| `ws_max_rate_hz` | `60`      | Max telemetry messages per second per client        |
| `web_root`       | *(empty)* | Folder to serve; empty means `web/dist`             |
| `log_level`      | `INFO`    | `DEBUG`, `INFO`, `WARNING`, `ERROR`                 |
| `database_path`  | *(empty)* | SQLite file; empty means `%APPDATA%\ForzaInfotainment\data.db` |
| `car_list_auto_update` | `true` | Download the newest car list from GitHub once a week |
| `car_list_url`   | gist raw URL | Where the weekly car list download comes from (must be `https://`) |

## Standalone build

```powershell
powershell -ExecutionPolicy Bypass -File scripts\build_exe.ps1
```

This produces `dist\ForzaInfotainment\ForzaInfotainment.exe` with the web app bundled.

## Project layout

```
forza_infotainment/
  app.py              CLI entry point (GUI or --headless)
  backend.py          Owns the asyncio loop thread; thread-safe start/stop API + snapshots
  config.py           Settings dataclass, JSON load/save
  netinfo.py          Local / LAN IP discovery
  keyboard.py         Simulated key presses (Windows SendInput) for the auto gearbox
  host_radio.py       Radio on the host: command validation, player protocol, headless no-op player
  telemetry/
    packet.py         Data Out packet layouts and decoder
    listener.py       Asyncio UDP listener + stats
  server/
    hub.py            WebSocket fan-out with rate limiting
    web.py            aiohttp: static web app, /ws, /api/status, /api/cars, /api/stats(/query, /cars), record writes
  storage/
    car_list.py       Car list parsing and validation (pure)
    car_features.py   Convertible / track / drift mode list parsing and validation (pure)
    database.py       SQLite schema, migrations, car import rules, car features, records
    stats.py          Record fields the web app may save + validation (pure)
    service.py        Runs it on the loop: DB worker thread, weekly download, API reads and writes
  data/               Bundled FH6 car ordinal list + its license, convertible / track / drift mode list
  ui/                 PySide6 desktop UI (Quick Start, Game Setup, Web Server, Logs) + Qt radio player
web/                      React infotainment screen (Vite, see web/README.md)
tests/                    pytest suite
tools/
  simulate_forza.py       Fake telemetry sender (drives a loop on the map; --drag for drag runs, --car N for a car ordinal)
  update_car_list.py      Refreshes the bundled car list from the gist
  make_placeholder_map.py Generates web/public/maps/placeholder.svg
scripts/build_exe.ps1     Standalone Windows build (PyInstaller)
.github/workflows/ci.yml  Tests, lint and build on every push / PR
```

## License

[MIT](LICENSE) for the source code. The MIT license does not cover the map artwork in `web/public/maps/autumn.webp`;
any rights in it belong to its respective owners. The bundled car ordinal list is MIT-licensed by its own author; see
`forza_infotainment/data/fh6_car_ordinals.LICENSE.txt`.
