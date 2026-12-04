import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";

import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { pageCount, pageRange } from "@/features/carStats/lib/tableQuery";

/** "11-20 of 43" and first / previous / next / last page buttons. */
export function TablePager({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const pages = pageCount(total, pageSize);
  const button = (label: string, target: number, icon: ReactNode) => (
    <Button
      variant="outline"
      size="icon-lg"
      className="size-11"
      aria-label={label}
      disabled={target === page || target < 1 || target > pages}
      onClick={() => onPage(target)}
    >
      {icon}
    </Button>
  );

  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground tabular-nums">{pageRange(page, pageSize, total)}</p>
      <div className="flex items-center gap-2">
        {button("First page", 1, <ChevronsLeft className="size-5" />)}
        {button("Previous page", page - 1, <ChevronLeft className="size-5" />)}
        <span className="min-w-20 text-center text-sm tabular-nums">
          {page} / {pages}
        </span>
        {button("Next page", page + 1, <ChevronRight className="size-5" />)}
        {button("Last page", pages, <ChevronsRight className="size-5" />)}
      </div>
    </nav>
  );
}
