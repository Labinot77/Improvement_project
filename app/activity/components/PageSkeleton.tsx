import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonChart, SkeletonRows, SkeletonText } from "@/app/components/loading";
import { CARD } from "@/constants/ui";

/*
 * The Physical Activity page before its workouts arrive: real cards, headings and labels,
 * placeholders where the numbers go, at the loaded sizes (desktop and phone).
 */

const TILES: (string | null)[] = ["Workouts this week", "Active time", null, "New PRs"]; // the third depends on your data

export function StatsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-hidden>
      {TILES.map((label, i) => (
        <div key={i} className={`${CARD} flex h-[142px] flex-col gap-3 p-5`}>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Skeleton className="size-7 rounded-lg" />
            {label ?? <Skeleton className="h-3.5 w-24" />}
          </div>
          <Skeleton className="h-7 w-16" />
          <Skeleton className="mt-auto h-3 w-28" />
        </div>
      ))}
    </div>
  );
}

export function WeekSkeleton() {
  return (
    <section className={`${CARD} flex min-h-[316px] flex-col p-5 sm:p-6 xl:min-h-[430px]`} aria-hidden>
      <h2 className="text-lg font-semibold">This week</h2>
      <Skeleton className="mt-1.5 h-3.5 w-48" />
      <div className="mt-5 grid flex-1 grid-cols-7 gap-2">
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} className="min-h-24 rounded-lg" />
        ))}
      </div>
    </section>
  );
}

export function ProgramSkeleton() {
  return (
    <section className={`${CARD} min-h-[414px] p-5 sm:p-6 xl:min-h-[430px]`} aria-hidden>
      <p className="text-xs font-medium text-brand">Up next</p>
      <Skeleton className="mt-3 h-7 w-44" />
      <Skeleton className="mt-2 h-3.5 w-28" />
      <SkeletonRows count={4} lead={false} className="mt-6" rowClassName="py-3" />
    </section>
  );
}

export function LogSkeleton() {
  return (
    <section className={`${CARD} h-[310px] overflow-hidden p-5 sm:p-6`} aria-hidden>
      <h2 className="text-lg font-semibold">History</h2>
      <div className="mt-5 space-y-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-14 w-full rounded-lg" />
          </div>
        ))}
      </div>
    </section>
  );
}

export function InsightsSkeleton() {
  return (
    <section className="min-h-[437px] space-y-4 xl:min-h-[453px]" aria-hidden>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Insights</h2>
        <Skeleton className="h-9 w-64 rounded-lg" />
      </div>
      <div className={`${CARD} p-6`}>
        <SkeletonText lines={1} className="w-40" />
        <SkeletonChart height={300} className="mt-6" />
      </div>
    </section>
  );
}
