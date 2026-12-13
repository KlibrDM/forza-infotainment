import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";

/**
 * First / previous / next / last page buttons for a station list (the same look as the Car stats pager).
 * `isLast` ends the list early when radio-browser runs out of stations before the country's count said it would.
 */
export function StationPager({
  page,
  pages,
  isLast,
  onPage,
}: {
  page: number;
  pages: number;
  isLast: boolean;
  onPage: (page: number) => void;
}) {
  const button = (label: string, target: number, disabled: boolean, icon: ReactNode) => (
    <Button
      variant="outline"
      size="icon-lg"
      className="size-11"
      aria-label={label}
      disabled={disabled || target === page}
      onClick={() => onPage(target)}
    >
      {icon}
    </Button>
  );
  const atStart = page <= 1;
  const atEnd = isLast || page >= pages;

  return (
    <nav aria-label="Station pages" className="flex items-center justify-center gap-2">
      {button("First page", 1, atStart, <ChevronsLeft className="size-5" />)}
      {button("Previous page", page - 1, atStart, <ChevronLeft className="size-5" />)}
      <span className="min-w-24 text-center text-sm tabular-nums">
        {page.toLocaleString()} / {pages.toLocaleString()}
      </span>
      {button("Next page", page + 1, atEnd, <ChevronRight className="size-5" />)}
      {button("Last page", pages, atEnd, <ChevronsRight className="size-5" />)}
    </nav>
  );
}
