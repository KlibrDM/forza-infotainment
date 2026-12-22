import {
  ArrowUpDown,
  Car,
  FlaskConical,
  Gauge,
  Info,
  Layers,
  ListChecks,
  MapIcon,
  MapPin,
  MapPinned,
  MessageSquareText,
  MonitorSpeaker,
  Mountain,
  Route,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { ToggleCard } from "@/features/settings/components/ToggleCard";
import { useGearboxStore } from "@/stores/gearboxStore";
import { useNavigationStore } from "@/stores/navigationStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";
import { useUiStore } from "@/stores/uiStore";

const GAME_CONTROLS: { icon: LucideIcon; title: string; description: string }[] = [
  {
    icon: Gauge,
    title: "Auto gearbox",
    description: "AUTO button at the top of the gear rail, and the Comfort / Dynamic / Sport modes: shifts up and down for you",
  },
  {
    icon: ArrowUpDown,
    title: "Drag gear selector",
    description: "Drag the gear knob into D or R to change direction, below 15 km/h",
  },
  {
    icon: Car,
    title: "Convertible, track & drift mode",
    description: "Button at the bottom of the gear rail, for cars that have one",
  },
];

type FeatureItem = { icon: LucideIcon; title: string; description: string };

const GPS_FEATURES: FeatureItem[] = [
  {
    icon: MapIcon,
    title: "Full map",
    description: "Expand button on the map: a large north-up map over the whole screen, to pan and zoom around",
  },
  {
    icon: MapPin,
    title: "Destinations",
    description: "Tap anywhere on the full map to drop a pin, then press Start Navigation",
  },
  {
    icon: Route,
    title: "Route along the roads",
    description:
      "Highlighted on the map and the instrument clusters, with the distance left. Only the road ahead is shown, and a new route is found if you take another way",
  },
];

const GPS_LIMITS: FeatureItem[] = [
  {
    icon: Layers,
    title: "Bridges can look like crossroads",
    description:
      "The road map is flat, so where one road passes over another it can't always tell whether you can turn there. Now and then a route may ask you to turn onto a road above or below you: just keep driving and it finds another way.",
  },
  {
    icon: Mountain,
    title: "Dirt tracks count as roads",
    description:
      "Gravel and dirt trails are on the road map just like paved roads, so a route may take you along a rough track to save distance.",
  },
];

const MARKER_FEATURES: FeatureItem[] = [
  {
    icon: MapPinned,
    title: "Places on the map",
    description: "Races, PR stunts, barn finds, houses, landmarks and more, each kind with its icon",
  },
  {
    icon: ListChecks,
    title: "Pick what shows",
    description: "Use the markers button on the map to show or hide each kind. Mascots and XP boards are hidden at first",
  },
  {
    icon: MessageSquareText,
    title: "Details",
    description: "Tap a marker to see what it is. With GPS navigation on, you can drive there from its popup",
  },
];

function FeatureList({ items, active }: { items: FeatureItem[]; active: boolean }) {
  return (
    <ul className="mt-3 space-y-2.5">
      {items.map(({ icon: Icon, title, description }) => (
        <li key={title} className="flex items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-background/60">
            <Icon aria-hidden className={active ? "size-5 text-primary" : "size-5 text-muted-foreground"} />
          </span>
          <span className="min-w-0">
            <span className="block text-sm">{title}</span>
            <span className="block text-xs text-muted-foreground">{description}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Warning({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="flex items-center gap-2 rounded-xl bg-warning/15 px-4 py-3 text-sm text-warning">
      <TriangleAlert aria-hidden className="size-4 shrink-0" />
      {children}
    </p>
  );
}

export function FeatureSettings() {
  const gameControls = useSettingsStore((s) => s.gameControls);
  const radioOnHost = useSettingsStore((s) => s.radioOnHost);
  const gpsNavigation = useSettingsStore((s) => s.gpsNavigation);
  const mapMarkers = useSettingsStore((s) => s.mapMarkers);
  const set = useSettingsStore((s) => s.set);
  const keyRelay = useTelemetryStore((s) => s.status?.input?.keyRelay);
  // false on a headless host; undefined before the first status, or on a host older than this feature.
  const hostRadio = useTelemetryStore((s) => (s.status ? s.status.audio?.hostRadio === true : undefined));

  const setGameControls = (on: boolean) => {
    set("gameControls", on);
    // Turning the controls back on later must not resume shifting on its own.
    if (!on) useGearboxStore.getState().setAutoEnabled(false);
  };

  const setGpsNavigation = (on: boolean) => {
    set("gpsNavigation", on);
    // Switching it back on later starts clean instead of resuming an old route.
    if (!on) {
      useNavigationStore.getState().stop();
      useNavigationStore.getState().clearSelection();
    }
  };

  const setMapMarkers = (on: boolean) => {
    set("mapMarkers", on);
    if (!on) useUiStore.getState().setMarkerMenuOpen(false);
  };

  return (
    <div className="space-y-2">
      <ToggleCard
        id="game-controls"
        title="Game controls"
        description="Lets this screen press keys in Forza through the host app. The game must be the focused window and use the same keys as Settings → Keybinds. While off, these controls are hidden and no keys are pressed."
        checked={gameControls}
        onCheckedChange={setGameControls}
      >
        <p className="mt-3 text-sm font-medium text-destructive">
          PC only. The game and the host app must run on the same PC.
        </p>
        <FeatureList items={GAME_CONTROLS} active={gameControls} />
      </ToggleCard>
      {gameControls && keyRelay === false && (
        <Warning>The host can't press keys: key simulation needs the host app running on Windows.</Warning>
      )}

      <ToggleCard
        id="radio-on-host"
        title="Play radio on the host PC"
        description="The radio comes out of the speakers of the PC running the Forza Infotainment app, instead of this device. Stations, play / pause and volume stay on this screen."
        checked={radioOnHost}
        onCheckedChange={(on) => set("radioOnHost", on)}
      >
        <p className="mt-3 flex items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-background/60">
            <MonitorSpeaker aria-hidden className={radioOnHost ? "size-5 text-primary" : "size-5 text-muted-foreground"} />
          </span>
          <span className="min-w-0 text-xs text-muted-foreground">
            Handy when this screen is a phone or tablet: the music plays with the game, and keeps playing on the PC if
            this screen goes to sleep.
          </span>
        </p>
      </ToggleCard>
      {radioOnHost && hostRadio === false && (
        <Warning>The host can't play the radio: it needs an up-to-date desktop app, not started with --headless.</Warning>
      )}

      <ToggleCard
        id="gps-navigation"
        title="GPS navigation"
        badge={
          <Badge variant="outline" className="border-warning/40 bg-warning/10 text-warning">
            <FlaskConical aria-hidden /> Experimental
          </Badge>
        }
        description="Pick a spot on a full-screen map and get a route there along the game's roads."
        checked={gpsNavigation}
        onCheckedChange={setGpsNavigation}
      >
        <FeatureList items={GPS_FEATURES} active={gpsNavigation} />
        <div className="mt-4 rounded-xl bg-background/60 px-4 py-3">
          <p className="flex items-center gap-2 text-sm font-medium">
            <Info aria-hidden className="size-4 shrink-0 text-warning" />
            Good to know
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Routes come from a community-made road map of the game world, not from the game itself, so they aren't
            always right:
          </p>
          <FeatureList items={GPS_LIMITS} active={false} />
        </div>
      </ToggleCard>

      <ToggleCard
        id="map-markers"
        title="Map markers"
        badge={
          <Badge variant="outline" className="border-warning/40 bg-warning/10 text-warning">
            <FlaskConical aria-hidden /> Experimental
          </Badge>
        }
        description="Shows places to find and things to do on the map, so you can head for them while you drive."
        checked={mapMarkers}
        onCheckedChange={setMapMarkers}
      >
        <FeatureList items={MARKER_FEATURES} active={mapMarkers} />
        <div className="mt-4 rounded-xl bg-background/60 px-4 py-3">
          <p className="flex items-center gap-2 text-sm font-medium">
            <Info aria-hidden className="size-4 shrink-0 text-warning" />
            Good to know
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            The places come from a community-made map, not from the game itself. Some may be missing, out of date or a
            little off.
          </p>
        </div>
      </ToggleCard>
    </div>
  );
}
