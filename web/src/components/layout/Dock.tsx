import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DOCK_ITEMS, type MenuItem } from "@/features/menu/menuItems";
import { DockVolume } from "@/features/radio/DockVolume";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/stores/settingsStore";
import { useUiStore } from "@/stores/uiStore";

function DockButton({
  item,
  active,
  onPress,
}: {
  item: MenuItem;
  active: boolean;
  onPress: () => void;
}) {
  const Icon = item.icon;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={item.label}
          aria-pressed={item.type === "screen" ? active : undefined}
          onClick={onPress}
          className={cn(
            "relative flex size-12 items-center justify-center rounded-xl text-foreground/80 transition-all",
            "hover:bg-muted hover:text-foreground active:scale-95",
            active && "bg-muted text-primary",
          )}
        >
          <Icon className="size-6" strokeWidth={1.75} />
          {active && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-primary" />}
        </button>
      </TooltipTrigger>
      <TooltipContent side="top">{item.label}</TooltipContent>
    </Tooltip>
  );
}

/** Bottom menu bar: app shortcuts in the middle, radio volume on the right. */
export function Dock() {
  const activeScreen = useUiStore((s) => s.activeScreen);
  const toggleScreen = useUiStore((s) => s.toggleScreen);
  const closeScreen = useUiStore((s) => s.closeScreen);
  const setMapMode = useUiStore((s) => s.setMapMode);
  const setMapExpanded = useUiStore((s) => s.setMapExpanded);
  const setSetting = useSettingsStore((s) => s.set);

  const handle = (item: MenuItem) => {
    if (item.type === "screen") {
      setMapMode("normal");
      toggleScreen(item.screen);
      return;
    }
    switch (item.action) {
      case "navigate":
        // Back to the dashboard map, following the car.
        closeScreen();
        setMapExpanded(false);
        setSetting("mapFollowCar", true);
        break;
    }
  };

  return (
    <footer className="flex h-18 shrink-0 items-center justify-between gap-4 px-3">
      {/* Balances the volume control so the buttons sit in the middle. From lg: as wide as the volume control, so they
          are centred on the dock (beside the gear rail). From 2xl: minus the gear rail, so they are centred on the
          whole screen. */}
      <div
        aria-hidden
        className="hidden shrink-0 lg:block lg:w-(--dock-volume-w) 2xl:w-[calc(var(--dock-volume-w)-var(--rail-w))]"
      />
      <nav aria-label="Menu" className="flex min-w-0 lg:flex-1 items-center justify-center gap-1 overflow-x-auto">
        {DOCK_ITEMS.map((item) => (
          <DockButton
            key={item.id}
            item={item}
            active={item.type === "screen" && activeScreen === item.screen}
            onPress={() => handle(item)}
          />
        ))}
      </nav>
      <DockVolume />
    </footer>
  );
}
