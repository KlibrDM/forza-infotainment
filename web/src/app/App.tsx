import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";

import { AppProviders } from "@/app/providers";
import { ErrorBoundary } from "@/app/ErrorBoundary";
import { CLUSTER_ROUTE, DASHBOARD_PATH } from "@/app/routes";
import { InfotainmentShell } from "@/components/layout/InfotainmentShell";
import { LandscapeOverlay } from "@/components/layout/LandscapeOverlay";
import { DragyTracker } from "@/features/dragy/DragyTracker";
import { AutoGearbox } from "@/features/gearbox/AutoGearbox";
import { NavigationEngine } from "@/features/navigation/NavigationEngine";
import { RadioEngine } from "@/features/radio/RadioEngine";
import { TelemetryConnection } from "@/features/telemetry/TelemetryConnection";
import { useWakeLock } from "@/hooks/useWakeLock";
import { useSettingsStore } from "@/stores/settingsStore";

const ClusterPage = lazy(() => import("@/features/clusters/ClusterPage").then((m) => ({ default: m.ClusterPage })));

function Dashboard() {
  return (
    <>
      <ErrorBoundary>
        <InfotainmentShell />
      </ErrorBoundary>
      {/* Outside the error boundary so it still covers the screen on phones in portrait if the app crashes. */}
      <LandscapeOverlay />
    </>
  );
}

export function App() {
  const keepAwake = useSettingsStore((s) => s.keepScreenAwake);
  useWakeLock(keepAwake);

  return (
    <BrowserRouter>
      <AppProviders>
        {/* Headless services live at the root so pages, screens and menus can never unmount them. */}
        <TelemetryConnection />
        <RadioEngine />
        <AutoGearbox />
        <DragyTracker />
        <NavigationEngine />
        <Routes>
          <Route path={DASHBOARD_PATH} element={<Dashboard />} />
          {/* Clusters fit any screen shape, phones in portrait included, so no landscape overlay here. */}
          <Route
            path={CLUSTER_ROUTE}
            element={
              <ErrorBoundary>
                <Suspense fallback={<div className="fixed inset-0 bg-black" />}>
                  <ClusterPage />
                </Suspense>
              </ErrorBoundary>
            }
          />
          <Route path="*" element={<Navigate to={DASHBOARD_PATH} replace />} />
        </Routes>
      </AppProviders>
    </BrowserRouter>
  );
}
