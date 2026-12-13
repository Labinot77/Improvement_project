import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonChart, SkeletonRows } from "@/app/components/loading";
import { CARD } from "@/constants/ui";
import type { ActivityTab } from "@/constants/fitness";
import { TabNav } from "./ActivityApp";
import { STAT_LABELS } from "./tabs/Progress";

/*
 * Physical Activity before its data arrives: the real tab bar and card frames with their
 * headings, placeholders where the data goes, for the tab in the URL.
 */

function TrainSkeleton() {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <section className={`${CARD} min-h-[420px] p-5 sm:p-6`}>
        <Skeleton className="h-3 w-14" />
        <Skeleton className="mt-3 h-7 w-44" />
        <Skeleton className="mt-2 h-3.5 w-28" />
        <SkeletonRows count={4} lead={false} className="mt-5" rowClassName="py-3" />
        <Skeleton className="mt-5 h-11 w-full rounded-lg" />
      </section>
      <div className="grid gap-6">
        <section className={`${CARD} p-5 sm:p-6`}>
          <h2 className="text-lg font-semibold">This week</h2>
          <Skeleton className="mt-1.5 h-3.5 w-32" />
          <Skeleton className="mt-3 h-1.5 w-full" />
          <div className="mt-4 grid grid-cols-7 gap-1.5">
            {Array.from({ length: 7 }, (_, i) => (
              <Skeleton key={i} className="h-[74px] rounded-lg" />
            ))}
          </div>
        </section>
        <section className={`${CARD} p-5 sm:p-6`}>
          <h2 className="text-lg font-semibold">Recent</h2>
          <SkeletonRows count={3} lead="size-9 rounded-lg" trail={false} className="mt-3" rowClassName="p-2" />
        </section>
      </div>
    </div>
  );
}

function CardsSkeleton({ toolbar }: { toolbar: boolean }) {
  return (
    <div className="space-y-5">
      {toolbar && (
        <div className="flex flex-col gap-3 sm:flex-row">
          <Skeleton className="h-10 w-full rounded-md sm:w-80" />
          <Skeleton className="h-10 w-full rounded-md sm:w-44" />
        </div>
      )}
      <div className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={`${CARD} h-[106px] space-y-2 p-4`}>
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-3.5 w-48" />
          </div>
        ))}
      </div>
    </div>
  );
}

function ProgressSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {STAT_LABELS.map((label) => (
          <div key={label} className={`${CARD} flex h-[136px] flex-col gap-3 p-5`}>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Skeleton className="size-7 rounded-lg" />
              {label}
            </div>
            <Skeleton className="h-7 w-16" />
            <Skeleton className="mt-auto h-3 w-28" />
          </div>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section className={`${CARD} p-5 sm:p-6`}>
          <h2 className="text-lg font-semibold">Progress per exercise</h2>
          <SkeletonChart height={256} className="mt-10" />
        </section>
        <section className={`${CARD} p-5 sm:p-6`}>
          <h2 className="text-lg font-semibold">Best sets</h2>
          <SkeletonRows count={4} lead={false} className="mt-8" rowClassName="py-3" />
        </section>
      </div>
    </div>
  );
}

function HistorySkeleton() {
  return (
    <section className={`${CARD} p-5 sm:p-6`}>
      <h2 className="text-lg font-semibold">History</h2>
      <div className="mt-4 space-y-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-[62px] w-full rounded-lg" />
          </div>
        ))}
      </div>
    </section>
  );
}

export function ActivitySkeleton({ tab }: { tab: ActivityTab }) {
  return (
    <div className="space-y-6" aria-hidden>
      <TabNav value={tab} />
      {tab === "train" && <TrainSkeleton />}
      {tab === "exercises" && <CardsSkeleton toolbar />}
      {tab === "try" && <CardsSkeleton toolbar={false} />}
      {tab === "progress" && <ProgressSkeleton />}
      {tab === "history" && <HistorySkeleton />}
    </div>
  );
}
