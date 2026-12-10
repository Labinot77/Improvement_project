import { Skeleton } from "@/components/ui/skeleton";

const card = "rounded-xl border border-border bg-card";

/** Everything under the Sleep header (last night, numbers, chart, history), until the nights arrive */
export function SleepBodySkeleton() {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]" aria-busy="true">
      <span className="sr-only" role="status">
        Loading sleep…
      </span>
      <div className="space-y-6" aria-hidden>
        <Skeleton className="h-60 rounded-xl" />
        <div className={`${card} grid grid-cols-3 divide-x divide-border`}>
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="space-y-2 p-4 sm:p-6">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-7 w-16" />
            </div>
          ))}
        </div>
        <div className={`${card} space-y-5 p-6`}>
          <div className="flex justify-between">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-9 w-32 rounded-lg" />
          </div>
          <Skeleton className="h-48 w-full" />
        </div>
      </div>
      <div className={`${card} space-y-3 p-6`} aria-hidden>
        <Skeleton className="h-6 w-36" />
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    </div>
  );
}
