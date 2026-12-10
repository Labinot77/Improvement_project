import { Flame } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import HeaderStat from "@/app/components/HeaderStat";
import { SkeletonChart, SkeletonRows, SkeletonText } from "@/app/components/loading";
import { CARD } from "@/constants/ui";
import { EYEBROW_COLOR } from "@/constants/progress/template";

/*
 * The To-do page before its tasks arrive: the real frames, labels and headings, with
 * placeholders only where numbers and tasks go. Same sizes as the loaded page (desktop and
 * phone), so nothing moves when it fills in.
 */

/** The streak box in the header */
export function StreakSkeleton() {
  return <HeaderStat icon={<Flame />} value={<Skeleton className="my-0.5 h-4 w-28" />} hint={<Skeleton className="mt-1.5 h-3 w-36" />} />;
}

const TILES = ["Best streak", "This week", "Momentum", "Completed"];
const TABS = ["Today", "Upcoming", "All", "Done"];

export function TodoBodySkeleton() {
  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-hidden>
        {TILES.map((label) => (
          <div key={label} className={`${CARD} flex h-[192px] flex-col gap-4 p-5`}>
            <Skeleton className="size-9 rounded-xl" />
            <div className="space-y-2.5">
              <p className="text-sm text-muted-foreground">{label}</p>
              <Skeleton className="h-7 w-16" />
            </div>
            <Skeleton className="mt-auto h-3 w-20" />
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,2.4fr)_minmax(0,1fr)]" aria-hidden>
        <section className="min-h-[320px] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex rounded-lg bg-muted p-1">
              {TABS.map((t, i) => (
                <span key={t} className={`flex h-7 items-center gap-1.5 rounded-md px-3 text-sm ${i === 0 ? "bg-card shadow-card" : "text-muted-foreground"}`}>
                  {t} <Skeleton className="h-3 w-3" />
                </span>
              ))}
            </div>
            <Skeleton className="h-8 w-56 rounded-lg" />
          </div>
          <Skeleton className="h-3 w-40" />
          <div className={CARD}>
            <SkeletonRows count={4} lead="size-6 rounded-full" />
          </div>
        </section>
        <aside className="space-y-6">
          <section className={`${CARD} h-[354px] p-6 sm:h-[370px] sm:p-8`}>
            <h2 className="text-lg font-semibold">Today&apos;s progress</h2>
            <Skeleton className="mx-auto mt-8 size-40 rounded-full" />
            <SkeletonText lines={2} className="mx-auto mt-8 max-w-60" />
          </section>
          <section className={`${CARD} h-[151px] p-6 sm:h-[167px] sm:p-8`}>
            <p className="text-xs font-medium text-brand">Focus tip</p>
            <SkeletonText lines={2} className="mt-5" line="h-5" />
          </section>
        </aside>
      </div>

      <section className="space-y-6" aria-hidden>
        <div>
          <p className={`text-sm font-medium ${EYEBROW_COLOR}`}>Insights</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight">How you&apos;re really doing</h2>
        </div>
        {/* Completions, consistency, by category: the loaded rows' heights (phone / desktop) */}
        {[
          ["h-[840px] lg:h-[426px]", "lg:grid-cols-[minmax(0,2.15fr)_minmax(0,1fr)]"],
          ["h-[594px] lg:h-[330px]", "lg:grid-cols-[minmax(0,2.15fr)_minmax(0,1fr)]"],
          ["h-[608px] md:h-[330px]", "md:grid-cols-2"],
        ].map(([height, cols], i) => (
          <div key={i} className={`grid gap-6 ${cols} ${height}`}>
            <div className={`${CARD} flex flex-col p-6`}>
              <Skeleton className="h-4 w-32" />
              <SkeletonChart height={180} className="mt-auto" />
            </div>
            <div className={`${CARD} p-6`}>
              <Skeleton className="h-4 w-24" />
              <SkeletonText lines={4} className="mt-6" />
            </div>
          </div>
        ))}
      </section>
    </>
  );
}
