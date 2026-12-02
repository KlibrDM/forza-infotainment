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
- **Relays key presses** requested by the dashboard (used by its auto gearbox; Windows only).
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

- Set the game's transmission to **Manual**, so the game doesn't shift on its own.
- Match the dashboard's keybinds to the game's: defaults **E** (shift up) and **Q** (shift down). Change them in the
  dashboard under **Settings → Keybinds** (letters and digits only).
- Run the host app on the same Windows PC as the game, with the game window focused. Simulated keys go to whichever
  window has focus. If the game runs as administrator, run the host app as administrator too, or Windows blocks the
  key presses.

Any device that can reach the dashboard can ask for a key press, so the app only relays single letters and digits
(never Enter, modifiers or other control keys).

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
| `pong`      | reply to a client `{"type":"ping"}`                                            |

### Messages (client → server, JSON)

| type       | payload                                                                                |
| ---------- | -------------------------------------------------------------------------------------- |
| `ping`     | keep-alive, answered with `pong`                                                       |
| `keyPress` | `{key}`: press and release one key (`a`-`z`, `0`-`9`); ignored while that key is held |

`status.input.keyRelay` is `true` when the host can simulate key presses (Windows).

Every client message is logged at `INFO` (Logs page and log file), as one escaped line capped at 200 characters.
The web app pings every 15 s, so expect one `ping` line per connected screen at that rate.

`data` contains every raw Forza field in camelCase (`currentEngineRpm`, `speed` in m/s, `tireTempFrontLeft`
in °F, `accel` 0-255, ...) plus a `derived` block with dashboard-ready values: `speedKmh`, `speedMph`,
`gear` (`"R"`, `"N"`, `"1"`...), `rpmRatio`, `throttle`/`brake`/`clutch` (0-1), `steer` (-1..1),
`powerKw`, `powerHp`, `tireTempC`, `carClass`, `drivetrain`.

`GET /api/status` returns the same status object as the WebSocket (listener state, port, LAN URLs).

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

This sends realistic 60 Hz Horizon packets to the listener.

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
  telemetry/
    packet.py         Data Out packet layouts and decoder
    listener.py       Asyncio UDP listener + stats
  server/
    hub.py            WebSocket fan-out with rate limiting
    web.py            aiohttp: static web app, /ws, /api/status
  ui/                 PySide6 desktop UI (Quick Start, Game Setup, Web Server, Logs)
web/                      React infotainment screen (Vite, see web/README.md)
tests/                    pytest suite
tools/
  simulate_forza.py       Fake telemetry sender (drives a loop on the map)
  make_placeholder_map.py Generates web/public/maps/placeholder.svg
scripts/build_exe.ps1     Standalone Windows build (PyInstaller)
.github/workflows/ci.yml  Tests, lint and build on every push / PR
```

## License

[MIT](LICENSE) for the source code. The MIT license does not cover the map artwork in `web/public/maps/autumn.webp`;
any rights in it belong to its respective owners.
