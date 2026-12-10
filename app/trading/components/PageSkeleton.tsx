import { Skeleton } from "@/components/ui/skeleton";

/** The trading numbers (filters, lifetime strip, stat tiles, charts, list), until the trades arrive */
export function TradesSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true">
      <span className="sr-only" role="status">
        Loading trades…
      </span>
      <div className="flex gap-2 overflow-hidden" aria-hidden>
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} className="h-8 w-24 shrink-0 rounded-full" />
        ))}
      </div>
      <Skeleton className="h-12 rounded-xl" aria-hidden />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 2xl:grid-cols-8" aria-hidden>
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-2" aria-hidden>
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
      <Skeleton className="h-96 rounded-xl" aria-hidden />
    </div>
  );
}

/** The whole page, until the workspace and its properties arrive (header, switcher, period bar, then the numbers) */
export function TradingPageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-2.5">
          <Skeleton className="h-9 w-56" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-9 w-32 max-sm:hidden" />
      </div>
      <div className="flex gap-3" aria-hidden>
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-9 w-48" />
      </div>
      <TradesSkeleton />
    </div>
  );
}
