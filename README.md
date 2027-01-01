# Forza Infotainment

**Turn a tablet, phone or second monitor into your car's infotainment screen for Forza Horizon 6.**

Forza Infotainment shows live details about the car you're driving, a map with your position, an internet radio, and a
performance timer that keeps your best runs. Run the app on your gaming PC, open the screen in any web browser on
your home network, and put it next to your wheel or monitor.

<img width="1490" height="840" alt="preview_1" src="https://github.com/user-attachments/assets/2db6aa05-115e-48c0-a725-c575cc539eb2" />

> This project is entirely vibe coded with Claude Code. It is provided "as is", without warranty of any kind, as
> described in the [MIT LICENSE](LICENSE).

> Unofficial fan project. Not affiliated with or endorsed by Microsoft, Xbox Game Studios or Playground Games.
> "Forza" and "Forza Horizon" are trademarks of Microsoft Corporation.

## What you get

- **Live car details:** speed, RPM, gear, the car's name, class and PI, and a top-down car that steers with you.
- **Live map:** your car's position on the map of the game world, either north-up or a GPS-style view that turns with
  the car. The map follows the game's weekly season (spring, summer, autumn, winter), or you can pick a season with
  the buttons in its top-left corner.
- **Radio:** thousands of internet radio stations, picked by country, with a mini player and volume controls always at
  hand. It can play on the screen itself or through your PC's speakers.
- **Performance timer:** times 0-60 mph, 0-100 mph, the quarter mile and top speed, like a drag timer. Your best results
  are saved for each car and performance level (PI). Find it as **Dragy** in the bottom bar.
- **Car stats:** every record you've set, filterable by class and car, and sortable.
- **Instrument clusters:** turn the screen into a car's instrument cluster, full screen. There are various clusters
  to choose from, from classic analog dials to fully digital ones, some with the live map. Pick one under
  **Instrument cluster** in the bottom bar; the X in the top-right corner takes you back. The radio keeps playing,
  and the AUTO button there turns the automatic gearbox on or off.
- **G-force meter:** swipe left on the car in the left panel (or click the dots below it) to see the g-forces when you
  accelerate, brake and corner. Swipe right to get the car back.
- **Live stats:** pedals, steering, engine, tyres, g-forces and race info, updated live.
- **Live chart:** the last 10, 20 or 30 seconds of power, torque, boost, speed, RPM, throttle, brake and gear as lines
  on one chart. Tap the values at the top to choose which ones are drawn. On a slow tablet, lower the updates per
  second from 60 to 30 or 20.
- **Optional game controls** (off until you turn them on): an automatic gearbox with Comfort, Dynamic and Sport modes, a
  gear knob you drag into Drive or Reverse, and a one-tap button for the convertible roof, track mode or drift mode.
- Your choice of units under **Settings → Display**: km/h or mph, °C or °F, power in hp, kW or PS, torque in Nm, lb-ft
  or kgf·m, and boost in psi, bar or kPa.
- Works on several screens at once, in dark or light mode, and keeps your settings on each device.

### Experimental

These features are still being worked on and may not always get things right. They're off until you turn them on in
**Settings → Features**.

- **GPS navigation:** open a full-screen map, tap where you want to go and press **Start Navigation**. The route
  follows the roads, shows only the part still ahead, and finds a new way if you take another turn.
- **Map markers:** races, PR stunts, barn finds, houses, landmarks and more on the map. Choose which kinds show with
  the markers button on the map, and tap one to see what it is (with GPS navigation on, you can also navigate there).

## What you need

- **Forza Horizon 6** on a Windows PC or an Xbox.
- A **Windows PC** to run the app. Usually the PC you play on; with an Xbox, any PC on the same network.
- A **tablet, phone or monitor** with a web browser, on the **same Wi-Fi or network** as that PC. The screen is made
  for landscape; phones work best turned sideways.
- **Internet access** on the screen for the radio (optional).

## Get started

### 1. Download and run the app

1. Download the latest **ForzaInfotainment** zip from the [Releases page](../../releases/latest).
2. Unzip it anywhere (for example your Documents folder) and run **ForzaInfotainment.exe**.
3. If Windows shows **"Windows protected your PC"**, choose **More info → Run anyway**. The app isn't code-signed,
   which is why Windows warns about it.
4. When Windows asks whether to let the app use the network, allow it on **Private networks**. Without this, your
   tablet can't open the screen and an Xbox can't send data.

The app opens on **Quick Start**, which shows everything below with copy buttons.

### 2. Turn on Data Out in the game

In Forza Horizon 6, go to **Settings → HUD and Gameplay**, scroll to the bottom and set:

| Setting             | Value                                                                         |
| ------------------- | ----------------------------------------------------------------------------- |
| Data Out            | On                                                                            |
| Data Out IP Address | `127.0.0.1` if the game runs on this PC; otherwise the address the app shows |
| Data Out IP Port    | The port the app shows (default `5300`)                                       |

The app listens for the game as soon as it opens. Its status turns green once data arrives (start driving if it
doesn't). If it says **Listener stopped**, press **Start listener**; to have that happen by itself, tick **Start
automatically when the app opens**.

### 3. Open the screen

- **On this PC:** press **Open dashboard in browser**.
- **On a tablet or phone:** join the same Wi-Fi as the PC and type the network address from Quick Start (it looks like
  `http://192.168.1.20:8080`) into the browser.

Tips:

- Tap the **fullscreen** button at the top of the screen to hide the browser's bars. On Android it also locks the screen
  to landscape.
- Set the tablet's own screen timeout to "never" (or plug it in) so it doesn't go dark mid-race.
- Bookmark the address or add it to your home screen for next time.

## Optional features

### Let the screen change gear for you

The automatic gearbox, the drag gear knob and the convertible / track / drift button work by pressing keys in the game
for you. They're off by default.

1. On the screen, open **Settings → Features** and turn on **Game controls**.
2. In the game, set the transmission to **Manual**.
3. Make sure the screen's **Settings → Keybinds** match the game's controls (defaults: **E** shift up, **Q** shift down,
   **G** toggle convertible).
4. Tap **AUTO** at the top of the gear bar on the left, and pick **Comfort**, **Dynamic** or **Sport**.

This only works when the app runs on the **same PC as the game**, with the game window in focus. If you run the game as
administrator, run the app as administrator too.

### Play the radio through your PC

On the screen, open **Settings → Features** and turn on **Play radio on the host PC**. You still pick stations and
change the volume on the screen, but the music comes out of the PC's speakers. The setting is per device.

## Troubleshooting

**The game is from the Microsoft Store or Game Pass and runs on the same PC, but no data arrives.**
Windows blocks Store apps from sending data to the same PC. Fix it once: open **PowerShell as administrator** and run

```powershell
Get-AppxPackage *Forza* | Select-Object Name, PackageFamilyName
```

then, with the `PackageFamilyName` it prints:

```powershell
CheckNetIsolation LoopbackExempt -a -n="<PackageFamilyName from above>"
```

The Steam version doesn't need this.

**No data arrives at all.**
Check that the port in the game matches the app exactly, that the app is allowed through **Windows Defender Firewall**
on Private networks, and that your network is set to **Private** in Windows (Settings → Network & internet).

**The tablet can't open the screen.**
Make sure it's on the same Wi-Fi as the PC (not a guest network), use the network address from Quick Start (not
`localhost`), and check the firewall as above.

**The map is covered by a gray "no data" screen.**
The game isn't sending data right now: it's paused, in a menu, or Data Out is off. It goes away once you're driving.

**The automatic gearbox doesn't shift.**
Check that **Game controls** is on, the game's transmission is **Manual**, the keybinds match, and the game window has
focus.

## Updating

Download the new release and replace the old folder. Your settings, records and car list are kept in
`%APPDATA%\ForzaInfotainment`, so nothing is lost.

## Privacy

Everything runs on your own network. The app doesn't collect anything about you. It goes online only to:

- **Load radio stations** from the free [radio-browser.info](https://www.radio-browser.info) directory, and stream the
  station you play.
- **Update the car list** once a week from GitHub (you can turn this off on the app's Game Setup page).

## Help and contributing

Found a bug or have an idea? [Open an issue](../../issues). Want to help build it? See
[CONTRIBUTING.md](CONTRIBUTING.md) and the technical docs in [docs/](docs/).

## Credits and license

- The code is [MIT licensed](LICENSE).
- The season maps (`web/public/maps/tiles/`) come from
  [these high-resolution FH6 seasonal maps](https://www.reddit.com/r/ForzaHorizon/comments/1td6qzb/8096x_hires_seasonal_maps_of_fh6_from_the_early/)
  shared on r/ForzaHorizon. The map artwork is **not** covered by the MIT license; any rights in it belong to its
  respective owners. The road lines drawn on the maps, and the road network GPS routes follow, are pulled from [forzagarage.com's world map](https://forzagarage.com/map/).
  The map markers come from the community-tracked [fh6hub map](https://fh6hub.com/forza-horizon-6-map). The marker icons (`web/public/maps/marker-icons/`)
  are not covered by the MIT license either; any rights in them belong to their respective owners.
- Car names come from the community-maintained
  [FH6 car ordinal list](https://gist.github.com/HDR/0659d1717bc61504bf83750628963f4f) by its GitHub author (MIT, see
  `forza_infotainment/data/fh6_car_ordinals.LICENSE.txt`). It is not an official Forza source, so a few cars may be
  missing or misnamed.
- Radio stations come from [radio-browser.info](https://www.radio-browser.info).
- Forza Horizon 6's Data Out format is assumed to match Forza Horizon 4 and 5. If something looks wrong, please
  [open an issue](../../issues).

## Screenshots

### Car stats

<img width="1490" height="840" alt="preview_2" src="https://github.com/user-attachments/assets/02037bf8-945c-4cce-a6ba-4f8e0ed55639" />


### Instrument cluster

<img width="1490" height="840" alt="preview_3" src="https://github.com/user-attachments/assets/6d7fcd5e-97b2-41db-90d5-9911d4e511ab" />
