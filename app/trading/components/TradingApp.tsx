"use client";

import { useMemo, useOptimistic, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { format, parseISO, subMonths } from "date-fns";
import { CandlestickChart, Plus, Settings2 } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/app/components/PageHeader";
import { useModal } from "@/providers/Modalprovider";
import { daysOfWeek, monthsBetween, tradeStats, weeksOfMonth, type WeekRow } from "@/app/trading/data/stats";
import { NO_RANGE, applyFilters, breakdownDimensions, filterDimensions, inRange, rangeActive, rangeLabel, seqSpan, type NumberRange, type TradeFilters } from "@/app/trading/data/filters";
import { containsDay, mondayOf, periodDates, periodLabel, periodQuery, type Period } from "@/app/trading/data/period";
import { removeTrade } from "@/app/trading/actions/main";
import { cn } from "@/lib/utils";
import { Breakdowns, DailyReturns, EquityChart, MonthCompare, StatGrid, WeeklyReturns } from "./Dashboard";
import { ActiveFilters, FilterRow, LifetimeStrip, PeriodBar, PropertyFilters, TradeRangeFilter, type ActiveTag } from "./Filters";
import { History } from "./History";
import { OptionsDrawer } from "./OptionsDrawer";
import { TradeForm } from "./TradeForm";
import { TradeView } from "./TradeView";
import type { Trade, TradeConfig, TradeLite } from "@/types/trading";

type Props = {
  period: Period;
  /** Full trades for the period (a day view gets its whole week) */
  trades: Trade[];
  /** Every trade, lightly: lifetime stats and number spans */
  lifetime: TradeLite[];
  config: TradeConfig;
  today: string;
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

export function TradingApp({ period, trades: serverTrades, lifetime, config, today }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const modal = useModal();
  const [navigating, startNav] = useTransition();
  const [, startDelete] = useTransition();
  const [loaded, removeLocal] = useOptimistic(serverTrades, (list: Trade[], id: string) => list.filter((t) => t.id !== id));
  const [filters, setFilters] = useState<TradeFilters>({});
  const [range, setRange] = useState<NumberRange>(NO_RANGE);
  const [week, setWeek] = useState<WeekRow | null>(null);
  const [form, setForm] = useState<{ key: number; trade: Trade | null; defaults?: Partial<Trade> } | null>(null);
  const [viewId, setViewId] = useState<string | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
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
    setForm({ key: Date.now(), trade: null, defaults: { date, optionIds: last ? last.optionIds.filter((id) => carry.has(id)) : [] } });
  }

  function confirmDelete(t: Trade) {
    modal.open("confirm", {
      title: `Delete trade #${t.seq}?`,
      description: `The ${format(parseISO(t.date), "d MMM")} trade (${t.resultR > 0 ? "+" : ""}${t.resultR}R) will be removed and the stats recalculated. Other trades keep their numbers.`,
      confirmLabel: "Delete",
      destructive: true,
      onConfirm: () => {
        setViewId(null);
        setForm(null);
        startDelete(async () => {
          removeLocal(t.id);
          const res = await removeTrade(t.id).catch(() => ({ error: "Couldn't reach the server." }));
          if (res.error) toast.error(`Couldn't delete: ${res.error}`);
          else toast.success("Trade deleted");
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
            <button type="button" onClick={() => setOptionsOpen(true)} className={ICON} aria-label="Configure trade properties" title="Configure trade properties">
              <Settings2 className="size-4" />
            </button>
            <button type="button" onClick={newTrade} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-brand px-4 text-sm font-medium text-primary-foreground shadow-glow hover:bg-gradient-brand-hover">
              <Plus className="size-4" /> New trade
            </button>
          </div>
        }
      />

      {lifetime.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-border px-6 py-16 text-center">
          <span className="grid size-12 place-items-center rounded-xl bg-[color-mix(in_oklab,var(--trade-accent)_14%,transparent)] text-[var(--trade-accent)]">
            <CandlestickChart className="size-6" />
          </span>
          <p className="mt-4 text-lg font-medium">Your first trade starts the stats</p>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">Record the result and whatever context you have. Win rate, net R, streaks and weekly returns are calculated for you.</p>
          <button type="button" onClick={newTrade} className="mt-5 inline-flex h-10 items-center gap-1.5 rounded-lg bg-gradient-brand px-5 text-sm font-medium text-primary-foreground shadow-glow">
            <Plus className="size-4" /> Record a trade
          </button>
        </div>
      ) : (
        <div className={cn("space-y-5 transition-opacity", navigating && "opacity-60")} aria-busy={navigating}>
          <PeriodBar period={period} today={today} onGo={go} />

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

              <History trades={shown} config={config} onOpen={(t) => setViewId(t.id)} title={`${shown.length} trade${shown.length === 1 ? "" : "s"}${week ? ` · week ${week.index}` : ""} · ${label}`} />
            </>
          )}
        </div>
      )}

      <TradeView
        trade={viewing}
        config={config}
        open={!!viewing}
        onOpenChange={(o) => !o && setViewId(null)}
        onEdit={(t) => setForm({ key: Date.now(), trade: t })}
        onDuplicate={(t) => setForm({ key: Date.now(), trade: null, defaults: { ...t, date: today } })}
        onDelete={confirmDelete}
      />
      {form && (
        <TradeForm
          key={form.key}
          open
          onOpenChange={(o) => !o && setForm(null)}
          trade={form.trade}
          defaults={form.defaults}
          config={config}
          onDelete={confirmDelete}
          onConfigure={() => setOptionsOpen(true)}
          today={today}
        />
      )}
      <OptionsDrawer open={optionsOpen} onOpenChange={setOptionsOpen} config={config} />
    </>
  );
}

