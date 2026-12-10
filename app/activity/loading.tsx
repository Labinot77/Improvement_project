import { Skeleton } from "@/components/ui/skeleton";
import { PAGE } from "@/constants/ui";
import { AddWorkoutSkeleton, InsightsSkeleton, LogSkeleton, ProgramSkeleton, StatsSkeleton, WeekSkeleton } from "./components/PageSkeleton";

// Shown for the moment before the page arrives (the page then streams its own parts)
export default function Loading() {
  return (
    <div className={PAGE} aria-busy="true">
      <span className="sr-only" role="status">
        Loading workouts…
      </span>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2.5">
          <Skeleton className="h-9 w-64 max-w-full" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <AddWorkoutSkeleton />
      </div>
      <StatsSkeleton />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <WeekSkeleton />
        <ProgramSkeleton />
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <LogSkeleton />
        <InsightsSkeleton />
      </div>
    </div>
  );
}
