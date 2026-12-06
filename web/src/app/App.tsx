import { AppProviders } from "@/app/providers";
import { ErrorBoundary } from "@/app/ErrorBoundary";
import { InfotainmentShell } from "@/components/layout/InfotainmentShell";
import { LandscapeOverlay } from "@/components/layout/LandscapeOverlay";
import { DragyTracker } from "@/features/dragy/DragyTracker";
import { AutoGearbox } from "@/features/gearbox/AutoGearbox";
import { RadioEngine } from "@/features/radio/RadioEngine";
import { TelemetryConnection } from "@/features/telemetry/TelemetryConnection";
import { useWakeLock } from "@/hooks/useWakeLock";
import { useSettingsStore } from "@/stores/settingsStore";

export function App() {
  const keepAwake = useSettingsStore((s) => s.keepScreenAwake);
  useWakeLock(keepAwake);

  return (
    <AppProviders>
      {/* Headless services live at the root so screens/menus can never unmount them. */}
      <TelemetryConnection />
      <RadioEngine />
      <AutoGearbox />
      <DragyTracker />
      <ErrorBoundary>
        <InfotainmentShell />
      </ErrorBoundary>
      {/* Outside the error boundary so it still covers the screen on phones in portrait if the app crashes. */}
      <LandscapeOverlay />
    </AppProviders>
  );
}
