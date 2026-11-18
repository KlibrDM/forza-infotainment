import { Crosshair } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { MAP_CONFIG } from "@/config/map";
import { SettingRow } from "@/features/settings/components/SettingRow";
import { useMapProjection } from "@/features/map/hooks/useMapProjection";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTelemetryStore } from "@/stores/telemetryStore";
import { useUiStore } from "@/stores/uiStore";

export function MapSettings() {
  const follow = useSettingsStore((s) => s.mapFollowCar);
  const trail = useSettingsStore((s) => s.mapShowTrail);
  const set = useSettingsStore((s) => s.set);
  const clearTrail = useTelemetryStore((s) => s.clearTrail);
  const setMapMode = useUiStore((s) => s.setMapMode);
  const { result } = useMapProjection();

  return (
    <div className="space-y-2">
      <SettingRow
        title="Calibration"
        description={
          result
            ? `${MAP_CONFIG.name} · ${result.method}, ${result.usedPoints} points, ${result.rmsError.toFixed(1)} px RMS`
            : `${MAP_CONFIG.name} · not calibrated`
        }
      >
        <Button onClick={() => setMapMode("calibrate")}>
          <Crosshair /> Calibrate map
        </Button>
      </SettingRow>
      <SettingRow title="Follow car" description="Keep the map centred on the car">
        <Switch checked={follow} onCheckedChange={(v) => set("mapFollowCar", v)} />
      </SettingRow>
      <SettingRow title="Show trail" description="Breadcrumb of the recently driven path">
        <Switch checked={trail} onCheckedChange={(v) => set("mapShowTrail", v)} />
      </SettingRow>
      <SettingRow title="Clear trail">
        <Button variant="outline" onClick={clearTrail}>
          Clear
        </Button>
      </SettingRow>
    </div>
  );
}
