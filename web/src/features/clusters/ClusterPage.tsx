import { Loader2 } from "lucide-react";
import { Suspense, useCallback, useEffect } from "react";
import { Navigate, useLocation, useNavigate, useParams } from "react-router";

import { ErrorBoundary } from "@/app/ErrorBoundary";
import { DASHBOARD_PATH } from "@/app/routes";
import { ClusterToolbar } from "@/features/clusters/components/ClusterToolbar";
import { findCluster } from "@/features/clusters/registry";

/**
 * Full-screen page of one instrument cluster (`/cluster/:clusterId`). The dashboard (map, details, gear rail, dock,
 * screens) is not rendered here at all; the headless services at the app root keep running, so the radio plays on
 * and the auto gearbox keeps shifting. Always dark, like a cluster at night. An unknown id goes to the dashboard.
 */
export function ClusterPage() {
  const { clusterId } = useParams();
  const cluster = findCluster(clusterId);
  const navigate = useNavigate();
  const location = useLocation();

  // Back to the dashboard: step back when we came from it (so the browser's back button doesn't return here), or
  // replace this page when it was opened directly (a bookmark, a reload).
  const close = useCallback(() => {
    if (location.key !== "default") navigate(-1);
    else navigate(DASHBOARD_PATH, { replace: true });
  }, [location.key, navigate]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  if (!cluster) return <Navigate to={DASHBOARD_PATH} replace />;
  const Cluster = cluster.component;

  return (
    <div className="dark fixed inset-0 bg-black text-foreground [color-scheme:dark]">
      <main className="absolute inset-0">
        <ErrorBoundary>
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center">
                <Loader2 className="size-6 animate-spin text-muted-foreground" />
              </div>
            }
          >
            <Cluster />
          </Suspense>
        </ErrorBoundary>
      </main>
      <ClusterToolbar title={cluster.name} onClose={close} />
    </div>
  );
}
