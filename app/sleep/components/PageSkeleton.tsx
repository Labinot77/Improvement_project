import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonChart, SkeletonRows } from "@/app/components/loading";
import { CARD } from "@/constants/ui";
import { TARGET_HOURS } from "@/constants/sleep/main";

/*
 * The Sleep page before the nights arrive: the real cards, headings and labels, placeholders
 * where the times and numbers go, at the loaded page's sizes (desktop and phone).
 */
const STATS = ["7-day average", "Usual sleep", `${TARGET_HOURS}h or more`];

export function SleepBodySkeleton() {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]" aria-hidden>
      <div className="space-y-6">
        <section className={`${CARD} min-h-[416px] p-6 sm:min-h-[284px]`}>
          <h2 className="text-lg font-semibold">How did you sleep last night?</h2>
          <Skeleton className="mt-2 h-3.5 w-64 max-w-full" />
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Skeleton className="h-16 rounded-lg" />
            <Skeleton className="h-16 rounded-lg" />
          </div>
          <Skeleton className="mt-6 h-2 w-full rounded-full" />
        </section>

        <div className={`${CARD} grid grid-cols-3 divide-x divide-border`}>
          {STATS.map((label) => (
            <div key={label} className="space-y-2 p-4 sm:p-6">
              <p className="text-xs text-muted-foreground sm:text-sm">{label}</p>
              <Skeleton className="h-6 w-16 sm:h-7" />
              <Skeleton className="hidden h-3 w-24 sm:block" />
            </div>
          ))}
        </div>

        <section className={`${CARD} p-6`}>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Duration</h2>
            <Skeleton className="h-8 w-32 rounded-lg" />
          </div>
          <SkeletonChart height={250} className="mt-6" />
        </section>
      </div>

      <section className={`${CARD} min-h-[694px] p-6`}>
        <h2 className="text-lg font-semibold">Last two weeks</h2>
        <Skeleton className="mt-2 h-3.5 w-56" />
        <SkeletonRows count={11} lead={false} className="mt-5 divide-y-0" rowClassName="py-3" />
      </section>
    </div>
  );
}
