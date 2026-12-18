import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonText } from "@/app/components/loading";
import { CARD, PREVIEW_CARD_HEIGHT } from "@/constants/ui";
import type { ReactNode } from "react";

/**
 * Journal and Lessons lists before they arrive: the filter bar (its own placeholder, passed in by
 * the page) and cards at the real card height in the real grid, so the list fills in without
 * anything moving.
 * Used by those routes' loading screens and the pages' own fallbacks alike.
 */
export default function ListSkeleton({ count = 8, toolbar }: { count?: number; /** the page's FilterBarSkeleton */ toolbar: ReactNode }) {
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">
        Loading…
      </span>
      {toolbar}
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" aria-hidden>
        {Array.from({ length: count }, (_, i) => (
          <li key={i} className={`${CARD} ${PREVIEW_CARD_HEIGHT} flex flex-col gap-4 p-5`}>
            <div className="flex items-center justify-between">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-5 w-14 rounded-md" />
            </div>
            <Skeleton className="h-4.5 w-3/4" />
            <SkeletonText lines={4} />
          </li>
        ))}
      </ul>
    </div>
  );
}
