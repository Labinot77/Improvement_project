import { Skeleton } from "@/components/ui/skeleton";
import { PAGE } from "@/constants/ui";

// Mirrors the dashboard grid so nothing jumps when it loads
const card = "rounded-xl border border-border bg-card";

export default function Loading() {
  return (
    <div className={PAGE} aria-busy="true">
      <span className="sr-only" role="status">
        Loading your dashboard…
      </span>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2.5">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-9 w-72 max-w-full" />
          <Skeleton className="h-4 w-48" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-20 rounded-lg" />
          <Skeleton className="h-9 w-28 rounded-lg" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-6 xl:grid-cols-12 xl:gap-5" aria-hidden>
        <div className={`${card} space-y-4 p-6 md:col-span-6 xl:col-span-5 xl:row-span-2`}>
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-2 w-full rounded-full" />
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-6 w-full" />
          ))}
        </div>
        {["md:col-span-6 lg:col-span-3 xl:col-span-4", "md:col-span-3 xl:col-span-3", "md:col-span-3 xl:col-span-4", "md:col-span-3 xl:col-span-3"].map((span, i) => (
          <div key={i} className={`${card} space-y-4 p-6 ${span}`}>
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-24 w-full" />
          </div>
        ))}
        {["md:col-span-3 xl:col-span-4", "md:col-span-6 lg:order-last xl:order-none xl:col-span-5", "md:col-span-6 lg:col-span-3 xl:col-span-3"].map((span, i) => (
          <div key={i} className={`${card} space-y-4 p-6 ${span}`}>
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-28 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
