import PageHeader from "@/app/components/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonChart, SkeletonStat, SkeletonTable, SkeletonText } from "@/app/components/loading";
import { CARD } from "@/constants/ui";

/*
 * The Trading page before its data arrives, at the loaded page's sizes (desktop and phone).
 *   TradingPageSkeleton  everything (route loading screen, and until the workspace is known):
 *                        the real title, then placeholders for switcher, periods and numbers
 *   TradesSkeleton       the numbers only, under the real header/switcher/periods while the
 *                        trades load (TradingApp `pending`)
 */

const HEADER = { title: "Trading Journal", subtitle: "Log every trade, review it, and let the numbers show what works." };

/**
 * `narrowed`: a period other than all time is shown, so the lifetime strip sits above the numbers
 * (the default view, a month, is narrowed). Heights are the loaded blocks' (phone / desktop).
 */
export function TradesSkeleton({ narrowed = true }: { narrowed?: boolean }) {
  return (
    <div className="space-y-5" aria-hidden>
      {/* Filter chips: one scrolling row on phones, wrapping rows on wider screens */}
      <div className="flex h-9 content-start gap-2 overflow-hidden sm:h-[116px] sm:flex-wrap">
        {[72, 64, 88, 72, 80, 64, 120, 84, 88, 96, 70, 76, 92, 68, 104, 80, 74, 90, 66, 96].map((w, i) => (
          <Skeleton key={i} className="h-8 shrink-0 rounded-full" style={{ width: w }} />
        ))}
      </div>

      {narrowed && <Skeleton className="h-[130px] rounded-xl sm:h-[46px]" />}

      {/* Stat tiles and the strip of extra metrics */}
      <div className="flex h-[752px] flex-col gap-3 sm:h-[327px]">
        <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className={`${CARD} p-4`}>
              <SkeletonStat value="w-16" />
            </div>
          ))}
        </div>
        <Skeleton className="h-[86px] shrink-0 rounded-xl" />
      </div>

      {/* Equity curve beside the returns chart */}
      <div className="grid h-[784px] gap-6 xl:h-[392px] xl:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className={`${CARD} flex flex-col p-5`}>
            <Skeleton className="h-4 w-32" />
            <Skeleton className="mt-2 h-3 w-48" />
            <SkeletonChart height={240} className="mt-auto" />
          </div>
        ))}
      </div>

      {/* Breakdowns */}
      <div className={`${CARD} h-[613px] p-5 xl:h-[324px]`}>
        <Skeleton className="h-4 w-40" />
        <Skeleton className="mt-4 h-8 w-full max-w-lg rounded-lg" />
        <SkeletonText lines={5} className="mt-6" />
      </div>

      {/* The trades */}
      <div className={`${CARD} min-h-[267px] overflow-hidden`}>
        <div className="px-5 pt-5">
          <Skeleton className="h-4 w-40" />
        </div>
        <SkeletonTable rows={5} cols={[0.5, 1, 0.6, 0.8, 1, 1, 1.2]} />
      </div>
    </div>
  );
}

export function TradingPageSkeleton() {
  return (
    <>
      <PageHeader
        {...HEADER}
        aside={
          <div className="flex items-center gap-2" aria-hidden>
            <Skeleton className="size-9 rounded-lg" />
            <Skeleton className="h-9 w-[122px] rounded-lg" />
          </div>
        }
      />
      <div className="mb-5" aria-hidden>
        <Skeleton className="h-[74px] w-full max-w-72 rounded-xl" />
      </div>
      <div className="space-y-5">
        <Skeleton className="h-9 w-full max-w-md rounded-lg" />
        <TradesSkeleton />
      </div>
    </>
  );
}
