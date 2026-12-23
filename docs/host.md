# Host app

The host app (`forza_infotainment/`, Python 3.10+) receives Forza Horizon 6's UDP **Data Out** telemetry and serves the
infotainment screen to any device on the network. For the big picture, see [architecture.md](architecture.md); for the
screen itself, see [web.md](web.md). To run it from source, see [CONTRIBUTING.md](../CONTRIBUTING.md).

The host app:

- **Listens for Data Out UDP packets** from the game and decodes them.
- **Serves the React screen** from `web/dist` over HTTP, reachable from any device on your network.
- **Pushes live telemetry over a WebSocket** (`/ws`) to every open screen.
- **Relays key presses** requested by the screen (its auto gearbox, gear selector and convertible / track / drift
  button, once turned on in the screen's Settings → Features; Windows only).
- **Plays the radio on this PC** when a screen asks for it (Settings → Features → Play radio on the host PC). Needs the
  desktop app (not `--headless`).
- **Keeps a car database** (car names and the records the screen saves) in SQLite.
- Has a **desktop control panel** (Qt) with Quick Start, Game Setup, Web Server and Logs pages.

## Command line

```
python -m forza_infotainment [--headless] [--config CONFIG] [--udp-port PORT] [--http-port PORT]
                             [--packet-format {auto,fh_dash,fm7_dash,fm2023_dash,sled}]
                             [--web-root DIR] [--no-udp] [--log-level {DEBUG,INFO,WARNING,ERROR}] [--version]
```

Command-line values override the config file for that run. `--no-udp` (headless only) skips starting the UDP listener.

### Headless mode

No window; useful on a spare PC or a server:

```bash
.venv\Scripts\python -m forza_infotainment --headless --udp-port 5300 --http-port 8080
```

Headless mode can't play the radio on the host PC (that uses Qt Multimedia, which needs the desktop app); screens then
show a warning under Settings → Features → Play radio on the host PC.

## Configuration

Settings are stored in `%APPDATA%\ForzaInfotainment\config.json` and logs in `%APPDATA%\ForzaInfotainment\logs\`.

| Key              | Default   | Description                                         |
| ---------------- | --------- | --------------------------------------------------- |
| `udp_host`       | `0.0.0.0` | Interface the UDP listener binds to                 |
| `udp_port`       | `5300`    | Must match "Data Out IP Port" in the game           |
| `udp_autostart`  | `true`    | Start the listener when the desktop app opens       |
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

## Web server and WebSocket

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

### WebSocket messages

Server → client (JSON):

| type        | payload                                                                        |
| ----------- | ------------------------------------------------------------------------------ |
| `hello`     | `{version, status}`, sent once on connect                                      |
| `telemetry` | `{seq, data}`: one decoded packet, max 60/s by default (`ws_max_rate_hz`)       |
| `status`    | `{status}`: listener started/stopped, or the stream started/stopped flowing     |
| `radio`     | `{status, url}`: host radio player state (`idle`, `loading`, `playing`, `error`); sent after `hello` and on change |
| `pong`      | reply to a client `{"type":"ping"}`                                            |

Client → server (JSON):

| type       | payload                                                                                |
| ---------- | -------------------------------------------------------------------------------------- |
| `ping`     | keep-alive, answered with `pong`                                                       |
| `keyPress` | `{key}`: press and release one key (`a`-`z`, `0`-`9`); ignored while that key is held |
| `radio`    | `{url, volume, muted}`: play `url` (`http`/`https`) on the host, or stop with `url: null`; `volume` 0-1 |

`status.input.keyRelay` is `true` when the host can simulate key presses (Windows). `status.audio.hostRadio` is `true`
when the host can play the radio (the desktop app).

Every client message is logged at `INFO` (Logs page and log file), as one escaped line capped at 200 characters.
The web app pings every 15 s, so expect one `ping` line per connected screen at that rate.

### Telemetry data

A `telemetry` message's `data` contains every raw Forza field in camelCase (`currentEngineRpm`, `speed` in m/s, `tireTempFrontLeft`
in °F, `accel` 0-255, ...) plus a `derived` block with dashboard-ready values: `speedKmh`, `speedMph`,
`gear` (`"R"`, `"N"`, `"1"`...), `rpmRatio`, `throttle`/`brake`/`clutch` (0-1), `steer` (-1..1),
`powerKw`, `powerHp`, `tireTempC`, `carClass`, `drivetrain`. `carClass` comes from the PI using the FH6 classes (D up
to 400, C 401-500, B 501-600, A 601-700, S1 701-800, S2 801-900, R 901-998, X 999); only when the PI is 0 (paused) it
falls back to the game's class number.

### HTTP API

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

## Key relay

The screen's auto gearbox, drag gear selector and convertible / track / drift button send `keyPress` messages; the host
presses the key on this PC with Windows `SendInput` (a no-op on other systems). The host is only a relay: every shift
decision is made in the web app (see [web.md](web.md)).

- Simulated keys go to whichever window has focus, so the game window must be focused. If the game runs as
  administrator, the host app must too, or Windows blocks the key presses.
- Any device that can reach the screen can send `keyPress`, so only single letters and digits are relayed (never Enter,
  modifiers or other control keys).

## Radio on the host

With Settings → Features → **Play radio on the host PC** on, the screen keeps the station list, play / pause, previous /
next and volume, and sends `radio` messages; the host plays the stream with Qt Multimedia (FFmpeg; `PySide6-Addons`) on
the Qt thread (`host_radio.py`, `ui/radio_player.py`). The setting is per device. The music keeps playing if the screen
disconnects (screen off, page closed); a screen that reconnects or reloads shows the station as playing again if it is
the one it had selected. Turning the setting off stops the host player if that screen had started it.

Any device that can reach the screen can ask the host to play a stream, so only `http`/`https` URLs are accepted (never
`file:` or other schemes). Headless runs use a no-op player that reports an error.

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
  hand in this repository. On startup the host copies it into the `car_features` table (schema v3; v4 drops the database
  constraint on the type, which `storage/car_features.py` validates) whenever the file changed since the last import,
  replacing what was there; an unchanged file is not imported again, and an invalid one is logged and ignored
  (the last good list is kept).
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
docs/                     These documents
web/                      React infotainment screen (Vite, see docs/web.md)
tests/                    pytest suite
tools/
  simulate_forza.py       Fake telemetry sender (drives a loop on the map; --drag for drag runs, --car N for a car ordinal)
  update_car_list.py      Refreshes the bundled car list from the gist
  make_placeholder_map.py Generates web/public/maps/placeholder.svg
  make_map_tiles.py       Cuts map images into the WebP tiles the web app loads (needs Pillow)
  make_app_icon.py        Renders the app icon to the .ico embedded in the .exe (run by build_exe.ps1)
scripts/build_exe.ps1     Standalone Windows build (PyInstaller)
.github/workflows/ci.yml  Tests, lint and build on every push / PR
```

