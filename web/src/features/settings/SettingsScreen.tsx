import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { APP_VERSION } from "@/config/env";
import { ConnectionSettings } from "@/features/settings/sections/ConnectionSettings";
import { DisplaySettings } from "@/features/settings/sections/DisplaySettings";
import { FeatureSettings } from "@/features/settings/sections/FeatureSettings";
import { KeybindSettings } from "@/features/settings/sections/KeybindSettings";
import { MapSettings } from "@/features/settings/sections/MapSettings";

/** Settings - opens over both the details panel and the map. */
export function SettingsScreen() {
  return (
    <Tabs defaultValue="display" orientation="vertical" className="h-full flex-row gap-6">
      <TabsList variant="line" className="h-fit w-48 shrink-0 flex-col items-stretch">
        <TabsTrigger value="display" className="justify-start py-2">Display & units</TabsTrigger>
        <TabsTrigger value="connection" className="justify-start py-2">Connection</TabsTrigger>
        <TabsTrigger value="map" className="justify-start py-2">Map</TabsTrigger>
        <TabsTrigger value="features" className="justify-start py-2">Features</TabsTrigger>
        <TabsTrigger value="keybinds" className="justify-start py-2">Keybinds</TabsTrigger>
        <TabsTrigger value="about" className="justify-start py-2">About</TabsTrigger>
      </TabsList>
      <div className="max-w-2xl min-w-0 flex-1">
        <TabsContent value="display">
          <DisplaySettings />
        </TabsContent>
        <TabsContent value="connection">
          <ConnectionSettings />
        </TabsContent>
        <TabsContent value="map">
          <MapSettings />
        </TabsContent>
        <TabsContent value="features">
          <FeatureSettings />
        </TabsContent>
        <TabsContent value="keybinds">
          <KeybindSettings />
        </TabsContent>
        <TabsContent value="about">
          <div className="space-y-1 rounded-xl bg-muted/40 px-4 py-3 text-sm">
            <p className="font-medium">Forza Infotainment</p>
            <p className="text-muted-foreground">Version {APP_VERSION}</p>
            <p className="text-muted-foreground">Live data from Forza Horizon 6 "Data Out" via the host app.</p>
          </div>
        </TabsContent>
      </div>
    </Tabs>
  );
}
