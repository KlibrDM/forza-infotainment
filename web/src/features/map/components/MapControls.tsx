import type L from "leaflet";
import { Compass, Crosshair, LocateFixed, MapIcon, MapPinned, Navigation, Minus, Plus, Route } from "lucide-react";
import type { ReactNode } from "react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/stores/settingsStore";
import { useUiStore } from "@/stores/uiStore";

export function ControlButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          aria-pressed={active}
          onClick={onClick}
          className={cn(
            "flex size-11 items-center justify-center rounded-xl bg-background text-foreground shadow-lg transition active:scale-95",
            "hover:bg-background [&_svg]:size-5",
            active && "text-primary",
          )}
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent side="left">{label}</TooltipContent>
    </Tooltip>
  );
}

/** Opens and closes the map marker menu (Settings → Features → Map markers); nothing while that is off. */
export function MarkerMenuButton() {
  const enabled = useSettingsStore((s) => s.mapMarkers);
  const open = useUiStore((s) => s.markerMenuOpen);
  const setOpen = useUiStore((s) => s.setMarkerMenuOpen);
  if (!enabled) return null;
  return (
    <ControlButton label={open ? "Close map markers" : "Map markers"} active={open} onClick={() => setOpen(!open)}>
      <MapPinned />
    </ControlButton>
  );
}

/** Moves the map buttons left of a side panel (calibration, map markers) instead of under it. */
export const BESIDE_PANEL = "right-[calc(min(360px,100%-1rem)+1.25rem)]";

/**
 * Floating map buttons (top-right). While the map is `covered` (no live data) only the expand button shows, above
 * the cover, so destinations can still be picked with the game paused.
 */
export function MapControls({ map, covered = false }: { map: L.Map | null; covered?: boolean }) {
  const follow = useSettingsStore((s) => s.mapFollowCar);
  const viewMode = useSettingsStore((s) => s.mapViewMode);
  const trail = useSettingsStore((s) => s.mapShowTrail);
  const setSetting = useSettingsStore((s) => s.set);
  const mapMode = useUiStore((s) => s.mapMode);
  const setMapMode = useUiStore((s) => s.setMapMode);
  const setMapExpanded = useUiStore((s) => s.setMapExpanded);
  const gpsNavigation = useSettingsStore((s) => s.gpsNavigation);
  const markerMenuOpen = useUiStore((s) => s.markerMenuOpen);
  const mapMarkers = useSettingsStore((s) => s.mapMarkers);
  const calibrating = mapMode === "calibrate";
  const carView = viewMode === "car";
  // The expanded map is part of GPS navigation (Settings → Features).
  const expandButton = gpsNavigation && !calibrating && (
    <ControlButton label="Expand map" onClick={() => setMapExpanded(true)}>
      <MapIcon />
    </ControlButton>
  );

  if (covered) return !expandButton ? null : <div className="absolute top-3 right-3 z-[1060] flex flex-col gap-2">{expandButton}</div>;

  return (
    <div
      className={cn(
        "absolute top-3 z-[1000] flex flex-col gap-2 transition-[right]",
        calibrating || (markerMenuOpen && mapMarkers) ? BESIDE_PANEL : "right-3",
      )}
    >
      {expandButton}
      {!calibrating && (
        <ControlButton
          label={carView ? "Switch to north-up map" : "Switch to car view"}
          active={carView}
          onClick={() => {
            setSetting("mapViewMode", carView ? "north" : "car");
            if (!carView) setSetting("mapFollowCar", true);
          }}
        >
          {carView ? <Compass /> : <Navigation />}
        </ControlButton>
      )}
      {!calibrating && !carView && (
        <ControlButton label={follow ? "Following car" : "Follow car"} active={follow} onClick={() => setSetting("mapFollowCar", !follow)}>
          <LocateFixed />
        </ControlButton>
      )}
      <ControlButton label="Zoom in" onClick={() => map?.zoomIn()}>
        <Plus />
      </ControlButton>
      <ControlButton label="Zoom out" onClick={() => map?.zoomOut()}>
        <Minus />
      </ControlButton>
      {!calibrating && <MarkerMenuButton />}
      <ControlButton label={trail ? "Hide trail" : "Show trail"} active={trail} onClick={() => setSetting("mapShowTrail", !trail)}>
        <Route />
      </ControlButton>
      <ControlButton
        label={calibrating ? "Finish calibration" : "Calibrate map"}
        active={calibrating}
        onClick={() => setMapMode(calibrating ? "normal" : "calibrate")}
      >
        <Crosshair />
      </ControlButton>
    </div>
  );
}
