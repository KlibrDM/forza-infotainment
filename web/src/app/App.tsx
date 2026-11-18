import { AppProviders } from "@/app/providers";
import { ErrorBoundary } from "@/app/ErrorBoundary";
import { InfotainmentShell } from "@/components/layout/InfotainmentShell";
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
      <ErrorBoundary>
        <InfotainmentShell />
      </ErrorBoundary>
    </AppProviders>
  );
}
