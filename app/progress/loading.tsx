import { Skeleton } from "@/components/ui/skeleton";
import { PAGE } from "@/constants/ui";

const card = "rounded-xl border border-border bg-card";

// Mirrors the To-do page: header, stat tiles, today + upcoming beside progress, weekly routine
export default function Loading() {
  return (
    <div className={PAGE} aria-busy="true">
      <span className="sr-only" role="status">
        Loading tasks…
      </span>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2.5">
          <Skeleton className="h-9 w-36" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-14 w-52 rounded-xl" />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-hidden>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className={`${card} space-y-3 p-5`}>
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-7 w-16" />
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,2.4fr)_minmax(0,1fr)]" aria-hidden>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-6 w-20" />
            <Skeleton className="h-9 w-48 rounded-lg" />
          </div>
          <div className={`${card} divide-y divide-border`}>
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="flex items-center gap-3 px-5 py-4">
                <Skeleton className="size-4 rounded" />
                <Skeleton className="h-4 flex-1" />
                <Skeleton className="h-5 w-16 rounded-md" />
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-6">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
      </div>

      <Skeleton className="h-72 rounded-xl" />
    </div>
  );
}
