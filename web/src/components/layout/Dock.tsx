import { Loader2 } from "lucide-react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DOCK_ITEMS, type MenuItem } from "@/features/menu/menuItems";
import { MiniPlayer } from "@/features/radio/MiniPlayer";
import { useRegisterCurrentCar } from "@/features/registration/useRegisterCurrentCar";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/stores/settingsStore";
import { useUiStore } from "@/stores/uiStore";

function DockButton({
  item,
  active,
  busy,
  onPress,
}: {
  item: MenuItem;
  active: boolean;
  busy?: boolean;
  onPress: () => void;
}) {
  const Icon = busy ? Loader2 : item.icon;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={item.label}
          aria-pressed={item.type === "screen" ? active : undefined}
          disabled={busy}
          onClick={onPress}
          className={cn(
            "relative flex size-12 items-center justify-center rounded-xl text-foreground/80 transition-all",
            "hover:bg-muted hover:text-foreground active:scale-95 disabled:opacity-70",
            active && "bg-muted text-primary",
          )}
        >
          <Icon className={cn("size-6", busy && "animate-spin")} strokeWidth={1.75} />
          {active && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-primary" />}
        </button>
      </TooltipTrigger>
      <TooltipContent side="top">{item.label}</TooltipContent>
    </Tooltip>
  );
}

/** Bottom menu bar: app shortcuts in the middle, media player on the right. */
export function Dock() {
  const activeScreen = useUiStore((s) => s.activeScreen);
  const toggleScreen = useUiStore((s) => s.toggleScreen);
  const closeScreen = useUiStore((s) => s.closeScreen);
  const setMapMode = useUiStore((s) => s.setMapMode);
  const setSetting = useSettingsStore((s) => s.set);
  const { register, isPending } = useRegisterCurrentCar();

  const handle = (item: MenuItem) => {
    if (item.type === "screen") {
      setMapMode("normal");
      toggleScreen(item.screen);
      return;
    }
    switch (item.action) {
      case "navigate":
        closeScreen();
        setSetting("mapFollowCar", true);
        break;
      case "register-car":
        register();
        break;
    }
  };

  return (
    <footer className="flex h-18 shrink-0 items-center gap-4 px-3">
      <nav aria-label="Menu" className="flex min-w-0 flex-1 items-center justify-center gap-1 overflow-x-auto">
        {DOCK_ITEMS.map((item) => (
          <DockButton
            key={item.id}
            item={item}
            active={item.type === "screen" && activeScreen === item.screen}
            busy={item.type === "action" && item.action === "register-car" && isPending}
            onPress={() => handle(item)}
          />
        ))}
      </nav>
      <MiniPlayer />
    </footer>
  );
}
