import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { SettingRow } from "@/features/settings/components/SettingRow";
import { useSettingsStore, type SpeedUnit, type TempUnit, type Theme } from "@/stores/settingsStore";

export function DisplaySettings() {
  const theme = useSettingsStore((s) => s.theme);
  const speedUnit = useSettingsStore((s) => s.speedUnit);
  const tempUnit = useSettingsStore((s) => s.tempUnit);
  const keepAwake = useSettingsStore((s) => s.keepScreenAwake);
  const set = useSettingsStore((s) => s.set);

  return (
    <div className="space-y-2">
      <SettingRow title="Appearance">
        <ToggleGroup type="single" variant="outline" value={theme} onValueChange={(v) => v && set("theme", v as Theme)}>
          <ToggleGroupItem value="dark" className="px-4">Dark</ToggleGroupItem>
          <ToggleGroupItem value="light" className="px-4">Light</ToggleGroupItem>
        </ToggleGroup>
      </SettingRow>
      <SettingRow title="Speed & distance">
        <ToggleGroup type="single" variant="outline" value={speedUnit} onValueChange={(v) => v && set("speedUnit", v as SpeedUnit)}>
          <ToggleGroupItem value="kmh" className="px-4">km/h</ToggleGroupItem>
          <ToggleGroupItem value="mph" className="px-4">mph</ToggleGroupItem>
        </ToggleGroup>
      </SettingRow>
      <SettingRow title="Temperature">
        <ToggleGroup type="single" variant="outline" value={tempUnit} onValueChange={(v) => v && set("tempUnit", v as TempUnit)}>
          <ToggleGroupItem value="c" className="px-4">°C</ToggleGroupItem>
          <ToggleGroupItem value="f" className="px-4">°F</ToggleGroupItem>
        </ToggleGroup>
      </SettingRow>
      <SettingRow title="Keep screen awake" description="Needs https or localhost; ignored elsewhere.">
        <Switch checked={keepAwake} onCheckedChange={(v) => set("keepScreenAwake", v)} />
      </SettingRow>
    </div>
  );
}
