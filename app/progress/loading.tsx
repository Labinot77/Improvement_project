import { Skeleton } from "@/components/ui/skeleton";
import { PAGE } from "@/constants/ui";
import { StreakSkeleton, TodoBodySkeleton } from "./components/PageSkeleton";

// Shown for the moment before the page arrives (the page then streams its own parts)
export default function Loading() {
  return (
    <div className={PAGE} aria-busy="true">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2.5">
          <Skeleton className="h-9 w-36" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <StreakSkeleton />
      </div>
      <TodoBodySkeleton />
    </div>
  );
}
