import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonText } from "@/app/components/loading";
import { CARD, PREVIEW_CARD_HEIGHT } from "@/constants/ui";

/**
 * Journal and Lessons lists before they arrive: the filter bar and search, the count line, and
 * cards at the real card height in the real grid, so the list fills in without anything moving.
 * Used by those routes' loading screens and the pages' own fallbacks alike.
 */
export default function ListSkeleton({ count = 8, toolbar = "h-[100px] lg:h-[44px]" }: { count?: number; /** the filter bar's loaded height (phone / desktop) */ toolbar?: string }) {
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">
        Loading…
      </span>
      <div className={`flex flex-col gap-3 overflow-hidden lg:flex-row lg:items-start lg:justify-between ${toolbar}`} aria-hidden>
        <div className="flex flex-wrap gap-2">
          {[44, 72, 64, 80, 70].map((w, i) => (
            <Skeleton key={i} className="h-9 rounded-lg" style={{ width: w }} />
          ))}
        </div>
        <Skeleton className="h-10 w-full rounded-lg lg:w-80" />
      </div>
      <div className="flex h-5 items-center">
        <Skeleton className="h-3.5 w-48" />
      </div>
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
