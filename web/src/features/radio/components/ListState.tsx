import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Loading / error / empty placeholder for the radio lists. */
export function ListState({
  loading,
  error,
  empty,
  onRetry,
}: {
  loading?: boolean;
  error?: string;
  empty?: string;
  onRetry?: () => void;
}) {
  if (loading) {
    return (
      <div className="flex h-40 items-center justify-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Loading" />
      </div>
    );
  }
  return (
    <div className="flex h-40 flex-col items-center justify-center gap-3 text-center text-sm text-muted-foreground">
      <p>{error ?? empty}</p>
      {error && onRetry && (
        <Button variant="outline" size="lg" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
