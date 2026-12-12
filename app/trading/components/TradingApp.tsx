"use client";

import { useMemo, useOptimistic, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { format, parseISO, subMonths } from "date-fns";
import { CandlestickChart, Plus, Settings2 } from "lucide-react";
import { toast } from "@/lib/toast";
import PageHeader from "@/app/components/PageHeader";
import { useModal } from "@/providers/Modalprovider";
import { daysOfWeek, monthsBetween, tradeStats, weeksOfMonth, type WeekRow } from "@/app/trading/data/stats";
import { NO_RANGE, applyFilters, breakdownDimensions, filterDimensions, inRange, rangeActive, rangeLabel, seqSpan, type NumberRange, type TradeFilters } from "@/app/trading/data/filters";
import { containsDay, mondayOf, periodDates, periodLabel, periodQuery, type Period } from "@/app/trading/data/period";
import { deleteTrades, removeTrade, switchWorkspace, type BulkDeleteResult } from "@/app/trading/actions/main";
import { useShareTradeConfig, useShareWorkspaces } from "./useTradeConfig";
import { WorkspaceSwitcher } from "./Workspaces";
import { cn } from "@/lib/utils";
import { Breakdowns, DailyReturns, EquityChart, MonthCompare, StatGrid, WeeklyReturns } from "./Dashboard";
import { ActiveFilters, FilterRow, LifetimeStrip, PeriodBar, PropertyFilters, TradeRangeFilter, type ActiveTag } from "./Filters";
import { History } from "./History";
import { TradeView } from "./TradeView";
import { TradesSkeleton } from "./PageSkeleton";
import type { Trade, TradeConfig, TradeLite, TradeWorkspace } from "@/types/trading";

type Props = {
  period: Period;
  /** Full trades for the period (a day view gets its whole week) */
  trades: Trade[];
  /** Every trade, lightly: lifetime stats and number spans */
  lifetime: TradeLite[];
  /** The active workspace's properties (config.workspace is the workspace everything here belongs to) */
  config: TradeConfig;
  /** Every workspace, for the switcher */
  workspaces: TradeWorkspace[];
  today: string;
  /**
   * Drawn before the trades have arrived (the page streams them): the header, workspace switcher
   * and period bar work already; the numbers below are placeholders until the trades are in.
   */
  pending?: boolean;
};

const ICON = "grid size-9 place-items-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";
const MAX_MONTHS = 60;

/** Months to compare beside the curve: the year, the range, or everything (last 5 years at most) */
function compareMonths(period: Period, lifetime: TradeLite[], today: string): { from: string; to: string } | null {
  const thisMonth = today.slice(0, 7);
  const cap = (from: string, to: string) => {
    const floor = format(subMonths(parseISO(`${to}-01`), MAX_MONTHS - 1), "yyyy-MM");
    return { from: from < floor ? floor : from, to };
  };
  if (period.kind === "month") return { from: format(subMonths(parseISO(`${period.month}-01`), 11), "yyyy-MM"), to: period.month };
  if (period.kind === "year") return { from: `${period.year}-01`, to: `${period.year}-12` };
  if (period.kind === "range") return cap(period.from.slice(0, 7), period.to.slice(0, 7));
  if (period.kind === "all") return cap(lifetime[0]?.date.slice(0, 7) ?? thisMonth, thisMonth);
  return null;
}

/*
 * Everything on this page belongs to one workspace (config.workspace). The page remounts this
 * component for each workspace (keyed by its id), so filters, the open trade and every derived
 * number start fresh; nothing from the previous workspace can stay on screen.
 */
export function TradingApp({ period, trades: serverTrades, lifetime, config, workspaces, today, pending }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const modal = useModal();
  const [navigating, startNav] = useTransition();
  const [, startDelete] = useTransition();
  // Deleted trades leave the page at once; if the server refuses, they come back when it answers
  const [loaded, removeLocal] = useOptimistic(serverTrades, (list: Trade[], ids: string | string[]) => {
    const gone = new Set(typeof ids === "string" ? [ids] : ids);
    return list.filter((t) => !gone.has(t.id));
  });

  /** Delete several trades (bulk action): gone from the page at once, then deleted on the server */
  const deleteMany = (ids: string[]) =>
    new Promise<BulkDeleteResult>((resolve) =>
      startDelete(async () => {
        removeLocal(ids);
        resolve(await deleteTrades(config.workspace.id, ids).catch(() => ({ error: "Couldn't reach the server. Check your connection and try again." })));
      }),
    );
  const [filters, setFilters] = useState<TradeFilters>({});
  const [range, setRange] = useState<NumberRange>(NO_RANGE);
  const [week, setWeek] = useState<WeekRow | null>(null);
  // The form and the properties manager open through the app-wide modal system, so they stack
  // over the trade detail (and each other) exactly like every other drawer in the app
  const openForm = (trade: Trade | null, defaults?: Partial<Trade>) => modal.open("trade_form", { trade, defaults, onDelete: confirmDelete });
  // Share the categories this page loaded, so the form (from here or the global Create) and the
  // Trade properties drawers open straight away without fetching them again
  useShareTradeConfig(config);
  useShareWorkspaces(workspaces);
  // Switching: remembered on the server, then the page reloads its data for the other workspace.
  // Until it arrives the current numbers are hidden, so the two are never mixed on screen.
  const [switchingTo, setSwitchingTo] = useState<string | null>(null);
  const [switching, startSwitch] = useTransition();
  function onSwitch(id: string) {
    setSwitchingTo(id);
    startSwitch(async () => {
      const res = await switchWorkspace(id).catch(() => ({ error: "Couldn't reach the server." }));
      if (res.error) {
        toast.error(`Couldn't switch: ${res.error}`);
        setSwitchingTo(null);
      }
    });
  }
  const workspace = config.workspace;
  const [viewId, setViewId] = useState<string | null>(null);
  const viewing = loaded.find((t) => t.id === viewId) ?? null;

  const filterDims = useMemo(() => filterDimensions(config), [config]);
  const breakdownDims = useMemo(() => breakdownDimensions(config), [config]);

  function go(p: Period) {
    setWeek(null);
    startNav(() => router.push(`${pathname}${periodQuery(p)}`, { scroll: false }));
  }
  const label = periodLabel(period, today);

  // 1. The period itself (a day view loaded its whole week)
  const trades = useMemo(() => {
    const { from, to } = periodDates(period);
    return loaded.filter((t) => (from == null || t.date >= from) && (to == null || t.date <= to));
  }, [loaded, period]);
  // 2. Property filters and the trade-number range. Everything below uses this one list.
  const narrowed = useMemo(() => applyFilters(trades, filters, filterDims).filter((t) => inRange(t.seq, range)), [trades, filters, filterDims, range]);
  // 3. A week picked inside a month view
  const shown = useMemo(() => (week ? narrowed.filter((t) => t.date >= week.from && t.date <= week.to) : narrowed), [narrowed, week]);

  const stats = useMemo(() => tradeStats(shown), [shown]);
  const lifetimeStats = useMemo(() => tradeStats(lifetime), [lifetime]);
  const lastSeq = seqSpan(lifetime)?.max ?? 0;
  const weeks = useMemo(() => (period.kind === "month" ? weeksOfMonth(period.month, narrowed) : []), [period, narrowed]);
  const days = useMemo(() => {
    if (period.kind !== "day" && period.kind !== "week") return [];
    const monday = period.kind === "day" ? mondayOf(period.day) : period.week;
    return daysOfWeek(monday, applyFilters(loaded, filters, filterDims).filter((t) => inRange(t.seq, range)));
  }, [period, loaded, filters, filterDims, range]);
  const compare = useMemo(() => compareMonths(period, lifetime, today), [period, lifetime, today]);
  const months = useMemo(() => (compare ? monthsBetween(compare.from, compare.to, lifetime) : []), [compare, lifetime]);

  // Trades in the number range that the period hides (only worth saying when the range is "only these")
  const outside = useMemo(() => {
    if (!rangeActive(range) || range.exclude || period.kind === "all") return 0;
    const { from, to } = periodDates(period);
    return lifetime.filter((t) => inRange(t.seq, range) && ((from && t.date < from) || (to && t.date > to))).length;
  }, [range, period, lifetime]);

  // Removable tags for everything that narrows the numbers
  const tags: ActiveTag[] = [
    ...(rangeActive(range) ? [{ id: "range", label: rangeLabel(range), onRemove: () => setRange(NO_RANGE) }] : []),
    ...filterDims
      .filter((d) => filters[d.id])
      .map((d) => ({ id: d.id, label: `${d.label}: ${d.name(filters[d.id]!)}`, onRemove: () => setFilters((f) => ({ ...f, [d.id]: undefined })) })),
    ...(week ? [{ id: "week", label: `Week ${week.index}`, onRemove: () => setWeek(null) }] : []),
  ];
  const resetAll = () => (setFilters({}), setRange(NO_RANGE), setWeek(null));
  const narrowedView = tags.length > 0 || period.kind !== "all";

  // New trade: today if it's in the period (else the period's last day), same session/bias as the last trade that day
  function newTrade() {
    const { to } = periodDates(period);
    const date = containsDay(period, today) || !to || to > today ? today : to;
    const last = [...loaded].reverse().find((t) => t.date === date);
    const carry = new Set(config.options.filter((o) => config.categories.some((c) => c.id === o.categoryId && (c.key === "session" || c.key === "daily_bias") && !c.archived) && !o.archived).map((o) => o.id));
    openForm(null, { date, optionIds: last ? last.optionIds.filter((id) => carry.has(id)) : [] });
  }

  function confirmDelete(t: Trade, closeForm?: () => void) {
    modal.open("confirm", {
      title: `Delete trade #${t.seq}?`,
      description: `The ${format(parseISO(t.date), "d MMM")} trade (${t.resultR > 0 ? "+" : ""}${t.resultR}R) will be removed and the stats recalculated. Other trades keep their numbers.`,
      confirmLabel: "Delete",
      destructive: true,
      onConfirm: () => {
        closeForm?.();
        setViewId(null);
        startDelete(async () => {
          removeLocal(t.id);
          const res = await removeTrade(t.id).catch(() => ({ error: "Couldn't reach the server." }));
          if (res.error) toast.error(`Couldn't delete: ${res.error}`);
        });
      },
    });
  }

  const curveNote = tags.length || period.kind !== "all" ? `Starts at 0R for the ${shown.length} trade${shown.length === 1 ? "" : "s"} shown` : "Running total of R across every trade";

  return (
    <>
      <PageHeader
        title="Trading Journal"
        subtitle="Log every trade, review it, and let the numbers show what works."
        aside={
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => modal.open("trade_options", {})} className={ICON} aria-label="Configure trade properties" title="Configure trade properties">
              <Settings2 className="size-4" />
            </button>
            <button type="button" onClick={newTrade} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-brand px-4 text-sm font-medium text-primary-foreground shadow-glow hover:bg-gradient-brand-hover">
              <Plus className="size-4" /> New trade
            </button>
          </div>
        }
      />

      <div className="mb-5">
        <WorkspaceSwitcher active={workspace} onSwitch={onSwitch} switchingTo={switching ? switchingTo : null} />
      </div>

      <div className={cn("transition-opacity duration-200", switching && "pointer-events-none opacity-0")} aria-busy={switching || undefined} inert={switching || undefined}>
        {pending ? (
          <div className="space-y-5">
            <PeriodBar period={period} today={today} onGo={go} />
            <TradesSkeleton narrowed={period.kind !== "all"} />
          </div>
        ) : lifetime.length === 0 ? (
          <div className="flex flex-col items-center rounded-xl border border-dashed border-border px-6 py-16 text-center">
            <span className="grid size-12 place-items-center rounded-xl bg-[color-mix(in_oklab,var(--trade-accent)_14%,transparent)] text-[var(--trade-accent)]">
              <CandlestickChart className="size-6" />
            </span>
            <p className="mt-4 text-lg font-medium">{workspaces.length > 1 ? `No trades in ${workspace.name} yet` : "Your first trade starts the stats"}</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">Record the result and whatever context you have. Win rate, net R, streaks and weekly returns are calculated for you.</p>
            <button type="button" onClick={newTrade} className="mt-5 inline-flex h-10 items-center gap-1.5 rounded-lg bg-gradient-brand px-5 text-sm font-medium text-primary-foreground shadow-glow">
              <Plus className="size-4" /> Record a trade
            </button>
          </div>
        ) : (
          <div className={cn("space-y-5 transition-opacity", navigating && "opacity-60")} aria-busy={navigating}>
            <PeriodBar period={period} today={today} onGo={go} />

            {/* The numbers fade in under the header and periods, which were already on screen */}
            <div className="reveal space-y-5">
            <FilterRow>
              <TradeRangeFilter range={range} onChange={setRange} last={lastSeq} />
              <PropertyFilters dims={filterDims} trades={trades} filters={filters} onChange={setFilters} />
            </FilterRow>

            <ActiveFilters
              shown={shown.length}
              inPeriod={trades.length}
              periodText={label}
              tags={tags}
              onReset={resetAll}
              outside={outside ? { count: outside, onShowAll: () => go({ kind: "all" }) } : null}
            />

            {narrowedView && <LifetimeStrip s={lifetimeStats} last={lastSeq} />}

            {trades.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">No trades in {label}. Use the arrows to look at another period, or record one.</p>
            ) : shown.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">
                <p>None of the {trades.length} trades in {label} match these filters.</p>
                <button type="button" onClick={resetAll} className="mt-3 h-9 rounded-lg border border-border px-4 font-medium text-foreground hover:bg-muted">
                  Reset filters
                </button>
              </div>
            ) : (
              <>
                <StatGrid s={stats} />

                <div className="grid items-start gap-6 xl:grid-cols-2">
                  <EquityChart trades={shown} subtitle={curveNote} />
                  {period.kind === "month" ? (
                    <WeeklyReturns weeks={weeks} active={week?.index ?? null} onPick={setWeek} />
                  ) : period.kind === "day" || period.kind === "week" ? (
                    <DailyReturns days={days} active={period.kind === "day" ? period.day : undefined} onPick={(day) => go({ kind: "day", day })} />
                  ) : (
                    <MonthCompare rows={months} onPick={(m) => m && go({ kind: "month", month: m })} title={period.kind === "year" ? `${period.year} by month` : "Month by month"} />
                  )}
                </div>

                <div className="grid items-start gap-6 xl:grid-cols-2">
                  <Breakdowns trades={shown} dims={breakdownDims} />
                  {period.kind === "month" && <MonthCompare rows={months} current={period.month} onPick={(m) => m && go({ kind: "month", month: m })} title="Last 12 months" />}
                </div>

                <History trades={shown} config={config} onOpen={(t) => setViewId(t.id)} onDeleteMany={deleteMany} title={`${shown.length} trade${shown.length === 1 ? "" : "s"}${week ? ` · week ${week.index}` : ""} · ${label}`} />
              </>
            )}
            </div>
          </div>
        )}
      </div>

      <TradeView
        trade={viewing}
        config={config}
        open={!!viewing}
        onOpenChange={(o) => !o && setViewId(null)}
        onEdit={(t) => openForm(t)}
        onDuplicate={(t) => openForm(null, { ...t, date: today })}
        onDelete={confirmDelete}
      />
    </>
  );
}

