"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem } from "@/components/ui/pagination";
import { cn } from "@/lib/utils";

type Props = {
  page: number;
  pages: number;
  onPage: (page: number) => void;
};

// First, last and neighbours of the current page
function pageList(page: number, pages: number): (number | "…")[] {
  const set = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages));
  const sorted = [...set].sort((a, b) => a - b);
  return sorted.flatMap((p, i) => (i && p - sorted[i - 1] > 1 ? (["…", p] as const) : [p]));
}

// ShadCN pagination for lists paged in the browser (no request when you change page)
export default function Pager({ page, pages, onPage }: Props) {
  if (pages <= 1) return null;
  const edge = (disabled: boolean) =>
    cn(buttonVariants({ variant: "ghost" }), "gap-1 px-2.5", disabled && "pointer-events-none opacity-40");

  return (
    <Pagination>
      <PaginationContent>
        <PaginationItem>
          <button type="button" onClick={() => onPage(page - 1)} aria-label="Previous page" disabled={page === 1} className={edge(page === 1)}>
            <ChevronLeftIcon className="size-4" />
            <span className="hidden sm:block">Previous</span>
          </button>
        </PaginationItem>
        {pageList(page, pages).map((p, i) =>
          p === "…" ? (
            <PaginationItem key={`e${i}`} className="hidden sm:block">
              <PaginationEllipsis />
            </PaginationItem>
          ) : (
            <PaginationItem key={p}>
              <button type="button" onClick={() => onPage(p)} aria-current={p === page ? "page" : undefined} className={buttonVariants({ variant: p === page ? "outline" : "ghost", size: "icon" })}>
                {p}
              </button>
            </PaginationItem>
          ),
        )}
        <PaginationItem>
          <button type="button" onClick={() => onPage(page + 1)} aria-label="Next page" disabled={page === pages} className={edge(page === pages)}>
            <span className="hidden sm:block">Next</span>
            <ChevronRightIcon className="size-4" />
          </button>
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
