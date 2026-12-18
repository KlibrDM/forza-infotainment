import { Link } from "react-router";

import { clusterPath } from "@/app/routes";
import { ClusterPreview } from "@/features/clusters/components/ClusterPreview";
import { CLUSTERS } from "@/features/clusters/registry";

/**
 * Dock screen: the instrument clusters to pick from. Opening one leaves the dashboard for the cluster's own page
 * (`ClusterPage`); its close button comes back here.
 */
export function ClustersScreen() {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-4">
      {CLUSTERS.map((cluster) => (
        <li key={cluster.id}>
          <Link
            to={clusterPath(cluster.id)}
            className="flex h-full flex-col overflow-hidden rounded-2xl bg-muted/50 outline-none transition hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98]"
          >
            <ClusterPreview name={cluster.name} preview={cluster.preview} />
            <span className="flex flex-col gap-1 p-4">
              <span className="font-semibold">{cluster.name}</span>
              <span className="text-sm text-muted-foreground">{cluster.description}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
