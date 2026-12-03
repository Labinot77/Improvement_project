import { Skeleton } from "@/components/ui/skeleton";
import { PAGE } from "@/constants/ui";

// Mirrors the calendar: header, month grid, side panel
export default function Loading() {
  return (
    <div className={PAGE} aria-busy="true">
      <span className="sr-only" role="status">
        Loading calendar…
      </span>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_18.5rem]">
        <div className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-9 w-80 max-w-full rounded-lg" />
          </div>
          <Skeleton className="h-0.5 w-full" />
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="grid grid-cols-7 border-b border-border">
              {Array.from({ length: 7 }, (_, i) => (
                <div key={i} className="p-2">
                  <Skeleton className="h-3 w-8" />
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {Array.from({ length: 35 }, (_, i) => (
                <div key={i} className="min-h-16 space-y-1.5 border-b border-r border-border p-1.5 md:min-h-32">
                  <Skeleton className="size-6 rounded-full" />
                  <Skeleton className="h-3 w-4/5 max-md:hidden" />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="space-y-4 max-xl:hidden">
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
