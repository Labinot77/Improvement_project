import { Skeleton } from "@/components/ui/skeleton";

const card = "rounded-xl border border-border bg-card";

/* Placeholders for each part of the Physical Activity page, shown until that part's data arrives */

export const AddWorkoutSkeleton = () => <Skeleton className="h-10 w-36 rounded-lg" />;

export function StatsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-hidden>
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className={`${card} space-y-3 p-5`}>
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-3 w-28" />
        </div>
      ))}
    </div>
  );
}

export function WeekSkeleton() {
  return (
    <div className={`${card} space-y-5 p-5 sm:p-6`} aria-hidden>
      <Skeleton className="h-6 w-28" />
      <div className="grid grid-cols-7 gap-2.5">
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} className="h-36 rounded-lg" />
        ))}
      </div>
    </div>
  );
}

export function ProgramSkeleton() {
  return (
    <div className={`${card} space-y-3 p-5 sm:p-6`} aria-hidden>
      <Skeleton className="h-4 w-16" />
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-12 w-full" />
    </div>
  );
}

export function LogSkeleton() {
  return (
    <div className={`${card} space-y-3 p-5 sm:p-6`} aria-hidden>
      <Skeleton className="h-6 w-24" />
      {Array.from({ length: 5 }, (_, i) => (
        <Skeleton key={i} className="h-16 w-full rounded-lg" />
      ))}
    </div>
  );
}

export function InsightsSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <Skeleton className="h-9 w-full rounded-lg" />
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}
