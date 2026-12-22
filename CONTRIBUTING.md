# Contributing to Forza Infotainment

Thanks for your interest! Bug reports, ideas and pull requests are all welcome. For anything bigger than a small fix,
please open an issue first so we can agree on the approach before you spend time on it. The issue forms ask for what's
needed to reproduce a bug, and the pull request template has the checklist below. Please report security problems
privately through the repository's **Security** tab, not in a public issue.

## The fastest way to get a feature built

Open a **Feature request** issue and describe what you'd like, as clearly as you can. That's the best and fastest way
to get a feature implemented: the repository owner can then mention `@claude` on the issue, and Claude (through the
project's GitHub Action) builds it on a branch, ready for a pull request that the owner reviews. Only the owner can start Claude,
so you don't need to do anything else; a good description of the problem and how it should behave is what helps most.

You're still welcome to build features yourself; the rest of this guide is for that.

## How the project is organised

| Part | Path | Stack | Reference |
| --- | --- | --- | --- |
| Host app | `forza_infotainment/` | Python 3.10+, asyncio, aiohttp, PySide6 (Qt) | [docs/host.md](docs/host.md) |
| Infotainment screen | `web/` | React 19, Vite, TypeScript, Tailwind v4, shadcn/ui, Zustand, TanStack Query, react-router, Leaflet, uPlot | [docs/web.md](docs/web.md) |

[docs/architecture.md](docs/architecture.md) explains how they fit together. The detailed coding conventions (threading
rules, folder structure, store and API patterns) are in [CLAUDE.md](CLAUDE.md); they apply to everyone, not just AI
assistants.

## Setting up

You need **Python 3.10+** and **Node.js** (CI uses Node 24). The project is developed on Windows; the host app runs
elsewhere too, but key presses (auto gearbox) only work on Windows.

**Windows, easiest:** double-click `launch.bat`. On first run it creates `.venv`, installs the Python dependencies and
builds the web app, then opens the desktop app. `launch.bat --headless` runs without the window; any other arguments
are passed to the app.

**Manual setup:**

```bash
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
```

```bash
cd web && npm install && npm run build
```

```bash
.venv\Scripts\python -m forza_infotainment
```

`requirements-dev.txt` adds pytest and PyInstaller to the app's own `requirements.txt`. Run the app with `--help` for
every option; see [docs/host.md](docs/host.md#command-line).

> **pip fails with `CERTIFICATE_VERIFY_FAILED`?** Your network inspects TLS (antivirus, corporate proxy).
> Add `--use-feature=truststore` to the `pip install` command so pip uses the Windows certificate store.

## Developing

Run three things side by side:

```bash
.venv\Scripts\python -m forza_infotainment --headless
```

```bash
.venv\Scripts\python tools\simulate_forza.py
```

```bash
cd web && npm run dev
```

Then open `http://localhost:5173/`. Vite reloads the screen as you edit, and proxies `/ws` and `/api` to the host app on
port 8080 (set `VITE_DEV_BACKEND` if it runs elsewhere). Frontend code always uses same-origin URLs; never hard-code
hosts or ports.

### Testing without the game

`tools/simulate_forza.py` sends realistic 60 Hz Horizon packets to the listener (default port 5300, `--port` to
change), with the car driving a loop on the map. Add `--drag` for drag runs instead of cruising (stop, launch from a
standstill, top speed, brake, every 30 s; each run is a little different), to try the Dragy screen, and `--car N` to
send a given car ordinal.

### Useful commands

| Command | What it does |
| --- | --- |
| `.venv\Scripts\python -m pytest -q` | Python tests |
| `npm run dev` (in `web/`) | Vite dev server on :5173 |
| `npm run lint` (in `web/`) | ESLint |
| `npm test` (in `web/`) | Unit tests (vitest) |
| `npm run build` (in `web/`) | Type-check and production build into `web/dist`, which the host app serves |
| `.venv\Scripts\python tools\update_car_list.py` | Refresh the bundled FH6 car list |
| `.venv\Scripts\python tools\make_placeholder_map.py` | Regenerate the placeholder map |

## Before you open a pull request

Run what applies to your change and mention any failures in the PR:

1. **Python changes:** `.venv\Scripts\python -m pytest -q`
2. **Web changes:** `npm run lint`, `npm test` and `npm run build` in `web/` (the build also type-checks).
3. **UI changes:** run the host app, the simulator and `npm run dev`, and check the screen in a browser at a landscape
   tablet size (for example 1366×800). Check light mode too; dark is the default. Screenshots in the PR help a lot.
4. **Docs:** update [README.md](README.md) for anything a player notices, and [docs/](docs/) for technical changes, in
   the same pull request.

CI (`.github/workflows/ci.yml`) runs the same checks on every push and pull request.

### Guidelines

- Keep pull requests small and focused on one thing.
- Prefer extending existing modules and patterns over adding libraries. If a new library is really needed, say why.
- Put pure logic in `lib/` folders (web) or pure modules (host) with tests.
- If you change a field in the telemetry JSON, update `web/src/types/telemetry.ts` in the same change.
- The screen is a touch-first kiosk UI: hit targets of at least 44 px, no hover-only controls.
- New instrument clusters are welcome: build them from the cluster kit (reading hooks, stage, dials) as described in
  [docs/web.md](docs/web.md#writing-a-cluster), and check them at phone, tablet and desktop sizes.
- When unsure about FH6 specifics (menu names, packet layout), say so in code comments and docs rather than presenting
  a guess as fact.
- Keep the security rules in [docs/architecture.md](docs/architecture.md#security-model): any device on the network can
  talk to the host.
- Never commit `.venv/`, `node_modules/`, `web/dist/`, `build/`, `dist/`, `*.spec`, `.env*` (except
  `web/.env.example`), logs, personal settings or personal data (names, emails, local paths).

### Map images

Only map files whitelisted in `.gitignore` are tracked (the season map tiles in `tiles/`, `placeholder.svg`, and the
GPS road network `roads.json`, made with `tools/make_road_network.py`, the map markers `markers.json` and their icons
in `marker-icons/`). Keep large originals outside `web/public/`, because Vite copies everything there into every build
and the `.exe`. The tiles are cut with `tools/make_map_tiles.py` (needs Pillow, in `requirements-dev.txt`) from the
full-quality originals. Re-encoding a map is fine only at the same pixel size, or its calibration breaks. To add or
calibrate a map, see [docs/web.md](docs/web.md#adding-your-map) and
[web/public/maps/README.md](web/public/maps/README.md).

## Building the Windows app

```powershell
powershell -ExecutionPolicy Bypass -File scripts\build_exe.ps1
```

This produces `dist\ForzaInfotainment\ForzaInfotainment.exe` with the web app bundled. The .exe embeds the app icon,
which `tools\make_app_icon.py` renders from the same drawing as the window icon (`ui/theme.app_icon`). If Explorer
still shows an older icon after a rebuild, that is its icon cache: rename the .exe or restart Explorer.

### Releasing

Releases are automated. From an up-to-date, clean `main`:

```powershell
.venv\Scripts\python tools\release.py patch
```

Use `patch`, `minor`, `major` or an exact version such as `1.4.0` (`--dry-run` shows what would change). The script:

1. refreshes the bundled car list (`tools\update_car_list.py`; skip with `--no-car-list`),
2. creates the branch `release/vX.Y.Z` and writes the version into every file that holds it: `pyproject.toml`,
   `forza_infotainment/__init__.py`, `web/package.json` and `web/package-lock.json`,
3. commits, pushes and opens the pull request "Release vX.Y.Z" with the GitHub CLI (`gh`; with `--no-push` it stops
   after the commit).

`main` only accepts pull requests, so the version lands through that PR. When it is merged, the **Release** workflow
(`.github/workflows/release.yml`) sees a version on `main` that has no tag yet, runs the tests, builds the app with
`scripts\build_exe.ps1` on Windows, and publishes the GitHub release `vX.Y.Z` (tag, generated notes and
`ForzaInfotainment-X.Y.Z-windows.zip`). If a run fails, fix the cause and use **Run workflow** on `main` to retry: it
only publishes versions that have no tag.

`python tools\release.py --check` prints the version and fails if the files disagree; a test runs the same check in
CI, so a hand edit that misses a file is caught.

## License

By contributing, you agree that your contributions are licensed under the project's [MIT license](LICENSE).
