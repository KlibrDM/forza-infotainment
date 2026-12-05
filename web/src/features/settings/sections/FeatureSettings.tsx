import { ArrowUpDown, Car, Gauge, TriangleAlert, type LucideIcon } from "lucide-react";

import { Checkbox } from "@/components/ui/checkbox";
import { useGearboxStore } from "@/stores/gearboxStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";

const GAME_CONTROLS: { icon: LucideIcon; title: string; description: string }[] = [
  { icon: Gauge, title: "Auto gearbox", description: "AUTO button at the top of the gear rail: shifts up and down for you" },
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

export function FeatureSettings() {
  const gameControls = useSettingsStore((s) => s.gameControls);
  const set = useSettingsStore((s) => s.set);
  const keyRelay = useTelemetryStore((s) => s.status?.input?.keyRelay);

  const setGameControls = (on: boolean) => {
    set("gameControls", on);
    // Turning the controls back on later must not resume shifting on its own.
    if (!on) useGearboxStore.getState().setAutoEnabled(false);
  };

  return (
    <div className="space-y-2">
      {/* The whole card is the label, so it is one large touch target. */}
      <label
        htmlFor="game-controls"
        className="flex cursor-pointer items-start gap-4 rounded-xl bg-muted/40 px-4 py-4 select-none"
      >
        <Checkbox
          id="game-controls"
          checked={gameControls}
          onCheckedChange={(v) => setGameControls(v === true)}
          className="mt-0.5 size-6 rounded-md [&_svg]:size-4!"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">Game controls</p>
          <p className="text-xs text-muted-foreground">
            Lets this screen press keys in Forza through the host app. The game must be the focused window and use the
            same keys as Settings → Keybinds. While off, these controls are hidden and no keys are pressed.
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
        </div>
      </label>
      {gameControls && keyRelay === false && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-warning/15 px-4 py-3 text-sm text-warning">
          <TriangleAlert aria-hidden className="size-4 shrink-0" />
          The host can't press keys: key simulation needs the host app running on Windows.
        </p>
      )}
    </div>
  );
}
