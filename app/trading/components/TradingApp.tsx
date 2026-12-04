"use client";

import { useMemo, useOptimistic, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { addMonths, format, parseISO } from "date-fns";
import { CandlestickChart, Check, ChevronDown, ChevronLeft, ChevronRight, ListFilter, Plus, Settings2, X } from "lucide-react";
import { toast } from "sonner";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import PageHeader from "@/app/components/PageHeader";
import { useModal } from "@/providers/Modalprovider";
import { OUTCOME_META, SIDE_META } from "@/constants/trading";
import { FILTER_KEYS, applyFilters, monthsBetween, tradeStats, weeksOfMonth, type TradeFilters, type WeekRow } from "@/app/trading/data/stats";
import { removeTrade } from "@/app/trading/actions/main";
import { cn } from "@/lib/utils";
import { Breakdowns, EquityChart, MonthCompare, StatGrid, WeeklyReturns } from "./Dashboard";
import { History } from "./History";
import { OptionsDrawer } from "./OptionsDrawer";
import { TradeForm } from "./TradeForm";
import { TradeView } from "./TradeView";
import type { Trade, TradeLite, TradeOptions } from "@/types/trading";

export type Period = { kind: "month"; month: string } | { kind: "year"; year: number } | { kind: "all" };

type Props = {
  period: Period;
  trades: Trade[];
  compare: { from: string; to: string; trades: TradeLite[] };
  options: TradeOptions;
  hasAny: boolean;
  today: string;
};

const SEG = "h-8 rounded-md px-3 text-sm transition-colors";
const ICON = "grid size-9 place-items-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";

/** Labels for filter values (W/L/BE, Long/Short, Yes/No) */
function valueLabel(id: keyof TradeFilters, v: string) {
  if (id === "outcome") return OUTCOME_META[v as Trade["outcome"]]?.label ?? v;
  if (id === "side") return SIDE_META[v as "long" | "short"]?.label ?? v;
  if (id === "plan") return v === "yes" ? "Followed plan" : "Broke plan";
  return v;
}

export function TradingApp({ period, trades: serverTrades, compare, options, hasAny, today }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const modal = useModal();
  const [navigating, startNav] = useTransition();
  const [, startDelete] = useTransition();
  const [trades, removeLocal] = useOptimistic(serverTrades, (list: Trade[], id: string) => list.filter((t) => t.id !== id));
  const [filters, setFilters] = useState<TradeFilters>({});
  const [week, setWeek] = useState<WeekRow | null>(null);
  const [form, setForm] = useState<{ key: number; trade: Trade | null; defaults?: Partial<Trade> } | null>(null);
  const [viewId, setViewId] = useState<string | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const viewing = trades.find((t) => t.id === viewId) ?? null;

  function go(p: Period) {
    const q = p.kind === "month" ? `?month=${p.month}` : p.kind === "year" ? `?year=${p.year}` : "?all=1";
    setWeek(null);
    startNav(() => router.push(`${pathname}${q}`, { scroll: false }));
  }
  const thisMonth = today.slice(0, 7);
  const step = (dir: -1 | 1) =>
    period.kind === "month" ? go({ kind: "month", month: format(addMonths(parseISO(`${period.month}-01`), dir), "yyyy-MM") }) : period.kind === "year" ? go({ kind: "year", year: period.year + dir }) : undefined;

  const label = period.kind === "month" ? format(parseISO(`${period.month}-01`), "MMMM yyyy") : period.kind === "year" ? String(period.year) : "All time";

  // Filters and the picked week narrow everything below: stats, charts and the list
  const filtered = useMemo(() => {
    const f = applyFilters(trades, filters);
    return week ? f.filter((t) => t.date >= week.from && t.date <= week.to) : f;
  }, [trades, filters, week]);
  const stats = useMemo(() => tradeStats(filtered), [filtered]);
  const weeks = useMemo(() => (period.kind === "month" ? weeksOfMonth(period.month, applyFilters(trades, filters)) : []), [period, trades, filters]);
  const months = useMemo(() => monthsBetween(compare.from, compare.to, compare.trades), [compare]);

  // Values to filter by: the user's options plus anything already used on a trade
  const filterValues = (id: keyof TradeFilters) => {
    const k = FILTER_KEYS.find((x) => x.id === id)!;
    if (id === "outcome") return ["win", "loss", "be"];
    if (id === "side") return ["long", "short"];
    if (id === "plan") return ["yes", "no"];
    const used = trades.flatMap((t) => [k.get(t)].flat()).filter((v): v is string => !!v);
    return [...new Set([...(k.field ? options[k.field].map((o) => o.value) : []), ...used])];
  };
  const activeFilters = FILTER_KEYS.filter((k) => filters[k.id]);

  // New trade: today (or the last day of a past month), same session/bias as the last trade that day
  function newTrade() {
    const date = period.kind === "month" && period.month !== thisMonth ? format(addMonths(parseISO(`${period.month}-01`), 1).getTime() - 86400000, "yyyy-MM-dd") : today;
    const last = [...trades].reverse().find((t) => t.date === date);
    setForm({ key: Date.now(), trade: null, defaults: { date, session: last?.session ?? null, dailyBias: last?.dailyBias ?? null } });
  }

  function confirmDelete(t: Trade) {
    modal.open("confirm", {
      title: "Delete trade?",
      description: `The ${format(parseISO(t.date), "d MMM")} trade (${t.resultR > 0 ? "+" : ""}${t.resultR}R) will be removed and the stats recalculated.`,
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

  return (
    <>
      <PageHeader
        title="Trading Journal"
        subtitle="Log every trade, review it, and let the numbers show what works."
        aside={
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setOptionsOpen(true)} className={ICON} aria-label="Edit dropdown options" title="Edit dropdown options">
              <Settings2 className="size-4" />
            </button>
            <button type="button" onClick={newTrade} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-brand px-4 text-sm font-medium text-primary-foreground shadow-glow hover:bg-gradient-brand-hover">
              <Plus className="size-4" /> New trade
            </button>
          </div>
        }
      />

      {!hasAny ? (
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
        <div className={cn("space-y-6 transition-opacity", navigating && "opacity-60")} aria-busy={navigating}>
          {/* Period: month / year / all, with arrows */}
          <div className="flex flex-wrap items-center gap-3">
            <div role="radiogroup" aria-label="Period" className="flex rounded-lg bg-muted p-0.5">
              {(["month", "year", "all"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={period.kind === k}
                  onClick={() => go(k === "month" ? { kind: "month", month: period.kind === "year" ? `${period.year}-${thisMonth.slice(5)}` : thisMonth } : k === "year" ? { kind: "year", year: period.kind === "month" ? Number(period.month.slice(0, 4)) : Number(today.slice(0, 4)) } : { kind: "all" })}
                  className={cn(SEG, period.kind === k ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground")}
                >
                  {k === "month" ? "Month" : k === "year" ? "Year" : "All time"}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              {period.kind !== "all" && (
                <button type="button" onClick={() => step(-1)} className={ICON} aria-label="Previous">
                  <ChevronLeft className="size-4" />
                </button>
              )}
              <h2 className="min-w-32 px-1 text-center text-lg font-semibold tabular-nums">{label}</h2>
              {period.kind !== "all" && (
                <button type="button" onClick={() => step(1)} className={ICON} aria-label="Next">
                  <ChevronRight className="size-4" />
                </button>
              )}
              {period.kind === "month" && period.month !== thisMonth && (
                <button type="button" onClick={() => go({ kind: "month", month: thisMonth })} className="ml-1 h-8 rounded-lg border border-border px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
                  This month
                </button>
              )}
            </div>
          </div>

          {/* Filters */}
          <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            <ListFilter className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            {FILTER_KEYS.map((k) => {
              const value = filters[k.id];
              const values = filterValues(k.id);
              if (!values.length) return null;
              return (
                <DropdownMenu key={k.id} modal={false}>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className={cn(
                        "inline-flex h-8 shrink-0 items-center gap-1 rounded-full border px-3 text-sm transition-colors",
                        value ? "border-transparent bg-foreground text-background" : "border-border text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {value ? valueLabel(k.id, value) : k.label}
                      <ChevronDown className="size-3.5 opacity-70" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="max-h-80 min-w-44 overflow-y-auto rounded-xl">
                    <DropdownMenuLabel className="text-xs text-muted-foreground">{k.label}</DropdownMenuLabel>
                    {values.map((v) => (
                      <DropdownMenuItem key={v} onSelect={() => setFilters((f) => ({ ...f, [k.id]: f[k.id] === v ? undefined : v }))} className="gap-2">
                        <Check className={cn("size-4", value === v ? "opacity-100" : "opacity-0")} />
                        {valueLabel(k.id, v)}
                      </DropdownMenuItem>
                    ))}
                    {value && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onSelect={() => setFilters((f) => ({ ...f, [k.id]: undefined }))} className="text-muted-foreground">
                          Any {k.label.toLowerCase()}
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              );
            })}
            {(activeFilters.length > 0 || week) && (
              <button
                type="button"
                onClick={() => (setFilters({}), setWeek(null))}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-2.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-3.5" /> Clear{week ? ` (incl. week ${week.index})` : ""}
              </button>
            )}
          </div>

          {trades.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">No trades in {label}. Use the arrows to look at another period, or record one.</p>
          ) : (
            <>
              <StatGrid s={stats} />

              <div className="grid items-start gap-6 xl:grid-cols-2">
                <EquityChart trades={filtered} />
                {period.kind === "month" ? (
                  <WeeklyReturns weeks={weeks} active={week?.index ?? null} onPick={setWeek} />
                ) : (
                  <MonthCompare rows={months} onPick={(m) => m && go({ kind: "month", month: m })} title={period.kind === "year" ? `${period.year} by month` : "Month by month"} />
                )}
              </div>

              <div className="grid items-start gap-6 xl:grid-cols-2">
                <Breakdowns trades={filtered} />
                {period.kind === "month" && <MonthCompare rows={months} current={period.month} onPick={(m) => m && go({ kind: "month", month: m })} title="Last 12 months" />}
              </div>

              <History trades={filtered} onOpen={(t) => setViewId(t.id)} title={week ? `Week ${week.index} · ${filtered.length}` : `${filtered.length} in ${label}`} />
            </>
          )}
        </div>
      )}

      <TradeView
        trade={viewing}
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
          options={options}
          onDelete={confirmDelete}
          today={today}
        />
      )}
      <OptionsDrawer open={optionsOpen} onOpenChange={setOptionsOpen} options={options} />
    </>
  );
}
