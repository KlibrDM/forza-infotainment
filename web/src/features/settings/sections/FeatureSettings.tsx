import { ArrowUpDown, Car, Gauge, MonitorSpeaker, TriangleAlert, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { ToggleCard } from "@/features/settings/components/ToggleCard";
import { useGearboxStore } from "@/stores/gearboxStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";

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
  const set = useSettingsStore((s) => s.set);
  const keyRelay = useTelemetryStore((s) => s.status?.input?.keyRelay);
  // false on a headless host; undefined before the first status, or on a host older than this feature.
  const hostRadio = useTelemetryStore((s) => (s.status ? s.status.audio?.hostRadio === true : undefined));

  const setGameControls = (on: boolean) => {
    set("gameControls", on);
    // Turning the controls back on later must not resume shifting on its own.
    if (!on) useGearboxStore.getState().setAutoEnabled(false);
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
        <ul className="mt-3 space-y-2.5">
          {GAME_CONTROLS.map(({ icon: Icon, title, description }) => (
            <li key={title} className="flex items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-background/60">
                <Icon aria-hidden className={gameControls ? "size-5 text-primary" : "size-5 text-muted-foreground"} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm">{title}</span>
                <span className="block text-xs text-muted-foreground">{description}</span>
              </span>
            </li>
          ))}
        </ul>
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
    </div>
  );
}
