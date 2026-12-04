"use client";

import { useState } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Hash, History as HistoryIcon, ListFilter, RotateCcw, X } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DatePicker } from "@/components/ui/date-picker";
import { CARD } from "@/constants/ui";
import { optionColor } from "@/constants/trading";
import { containsDay, periodLabel, stepPeriod, switchKind, type Period, type PeriodKind } from "@/app/trading/data/period";
import { NO_RANGE, rangeActive, rangeLabel, type Dimension, type NumberRange, type TradeFilters } from "@/app/trading/data/filters";
import type { TradeStats } from "@/app/trading/data/stats";
import { cn } from "@/lib/utils";
import { RValue, pct } from "./ui";
import type { Trade } from "@/types/trading";

const SEG = "h-8 shrink-0 rounded-md px-2.5 text-sm transition-colors sm:px-3";
const ICON = "grid size-9 shrink-0 place-items-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";
const CHIP = "inline-flex h-8 shrink-0 items-center gap-1 rounded-full border px-3 text-sm transition-colors";
const CHIP_ON = "border-transparent bg-foreground text-background";
const CHIP_OFF = "border-border text-muted-foreground hover:text-foreground";

const KINDS: { kind: PeriodKind; label: string }[] = [
  { kind: "day", label: "Day" },
  { kind: "week", label: "Week" },
  { kind: "month", label: "Month" },
  { kind: "year", label: "Year" },
  { kind: "range", label: "Custom" },
  { kind: "all", label: "All time" },
];

/* --------------------------------- Period bar --------------------------------- */

export function PeriodBar({ period, today, onGo }: { period: Period; today: string; onGo: (p: Period) => void }) {
  const steppable = period.kind !== "all";
  const back = period.kind !== "all" && period.kind !== "range" && !containsDay(period, today);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <div role="radiogroup" aria-label="Period" className="-mx-4 flex overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="flex rounded-lg bg-muted p-0.5">
          {KINDS.map(({ kind, label }) => (
            <button
              key={kind}
              type="button"
              role="radio"
              aria-checked={period.kind === kind}
              onClick={() => period.kind !== kind && onGo(switchKind(period, kind, today))}
              className={cn(SEG, period.kind === kind ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground")}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-w-0 flex-wrap items-center gap-1">
        {steppable && (
          <button type="button" onClick={() => onGo(stepPeriod(period, -1))} className={ICON} aria-label="Previous period">
            <ChevronLeft className="size-4" />
          </button>
        )}
        {period.kind === "day" || period.kind === "week" ? (
          <DatePicker
            value={period.kind === "day" ? period.day : period.week}
            onChange={(d) => onGo(period.kind === "day" ? { kind: "day", day: d } : switchKind({ kind: "day", day: d }, "week", today))}
            aria-label={period.kind === "day" ? "Pick a day" : "Pick a day in the week"}
            className="h-9 w-auto min-w-0 border-transparent bg-transparent px-2 text-lg font-semibold hover:bg-muted [&>svg]:hidden"
          />
        ) : period.kind === "range" ? (
          <div className="flex items-center gap-1.5">
            <DatePicker value={period.from} max={period.to} onChange={(d) => onGo({ ...period, from: d })} aria-label="From" className="h-9 w-auto" />
            <span className="text-muted-foreground">–</span>
            <DatePicker value={period.to} min={period.from} onChange={(d) => onGo({ ...period, to: d })} aria-label="To" className="h-9 w-auto" />
          </div>
        ) : (
          <h2 className="min-w-28 px-1 text-center text-lg font-semibold tabular-nums">{periodLabel(period, today)}</h2>
        )}
        {period.kind === "week" && <span className="px-1 text-sm text-muted-foreground">{periodLabel(period)}</span>}
        {steppable && (
          <button type="button" onClick={() => onGo(stepPeriod(period, 1))} className={ICON} aria-label="Next period">
            <ChevronRight className="size-4" />
          </button>
        )}
        {back && (
          <button type="button" onClick={() => onGo(switchKind({ kind: "day", day: today }, period.kind, today))} className="ml-1 h-8 rounded-lg border border-border px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
            {period.kind === "day" ? "Today" : `This ${period.kind}`}
          </button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------ Trade-number range ------------------------------ */

const toNum = (s: string) => (s.trim() === "" || !/^\d+$/.test(s.trim()) ? null : Number(s.trim()));

/** "Trades #…" chip: pick a batch by number, keep it or leave it out */
export function TradeRangeFilter({ range, onChange, last }: { range: NumberRange; onChange: (r: NumberRange) => void; last: number }) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [exclude, setExclude] = useState(false);
  const on = rangeActive(range);
  const f = toNum(from);
  const t = toNum(to);
  const invalid = (from.trim() !== "" && f == null) || (to.trim() !== "" && t == null) || (f != null && t != null && f > t);

  function sync(o: boolean) {
    if (o) {
      setFrom(range.from == null ? "" : String(range.from));
      setTo(range.to == null ? "" : String(range.to));
      setExclude(range.exclude);
    }
    setOpen(o);
  }
  function apply(r: NumberRange) {
    onChange(r);
    setOpen(false);
  }

  // Quick picks: the last 20 / 50, and batches of 20 (most recent first)
  const batches: { from: number; to: number }[] = [];
  for (let s = Math.max(0, Math.floor((last - 1) / 20)) * 20 + 1; s >= 1 && batches.length < 6; s -= 20) batches.push({ from: s, to: s + 19 });

  return (
    <Popover open={open} onOpenChange={sync}>
      <PopoverTrigger asChild>
        <button type="button" className={cn(CHIP, on ? CHIP_ON : CHIP_OFF)}>
          <Hash className="size-3.5 opacity-70" />
          {on ? rangeLabel(range).replace(/^Trades /, "") : "Trade #"}
          <ChevronDown className="size-3.5 opacity-70" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 space-y-4 rounded-xl p-4">
        <div>
          <p className="text-sm font-semibold">Trade numbers</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Every trade keeps its number (#1 is your first). {last ? `You're at #${last}.` : ""}</p>
        </div>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!invalid) apply(f == null && t == null ? NO_RANGE : { from: f, to: t, exclude });
          }}
        >
          <div role="radiogroup" aria-label="Keep or leave out" className="flex rounded-lg bg-muted p-0.5">
            {[false, true].map((x) => (
              <button key={String(x)} type="button" role="radio" aria-checked={exclude === x} onClick={() => setExclude(x)} className={cn(SEG, "flex-1", exclude === x ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground")}>
                {x ? "Leave these out" : "Only these"}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
            <label className="text-xs font-medium text-muted-foreground">
              From #
              <input inputMode="numeric" value={from} onChange={(e) => setFrom(e.target.value)} placeholder="1" className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-3 text-sm tabular-nums text-foreground focus-visible:border-primary/70 focus-visible:outline-none" />
            </label>
            <span className="pb-2 text-muted-foreground">–</span>
            <label className="text-xs font-medium text-muted-foreground">
              To #
              <input inputMode="numeric" value={to} onChange={(e) => setTo(e.target.value)} placeholder={last ? String(last) : "20"} className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-3 text-sm tabular-nums text-foreground focus-visible:border-primary/70 focus-visible:outline-none" />
            </label>
          </div>
          {invalid && <p className="text-xs text-destructive">Use whole numbers, with From no higher than To.</p>}
          <div className="flex gap-2">
            {on && (
              <button type="button" onClick={() => apply(NO_RANGE)} className="h-9 flex-1 rounded-lg border border-border text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
                Clear
              </button>
            )}
            <button type="submit" disabled={invalid} className="h-9 flex-1 rounded-lg bg-foreground text-sm font-medium text-background disabled:opacity-50">
              Apply
            </button>
          </div>
        </form>
        {last > 0 && (
          <div className="space-y-2 border-t border-border pt-3">
            <p className="text-xs font-medium text-muted-foreground">Quick picks</p>
            <div className="flex flex-wrap gap-1.5">
              {[20, 50].filter((n) => last > n).map((n) => (
                <button key={n} type="button" onClick={() => apply({ from: last - n + 1, to: null, exclude: false })} className="h-7 rounded-md bg-muted px-2.5 text-xs hover:bg-foreground/10">
                  Last {n}
                </button>
              ))}
              {batches.map((b) => (
                <button key={b.from} type="button" onClick={() => apply({ ...b, exclude: false })} className="h-7 rounded-md bg-muted px-2.5 text-xs tabular-nums hover:bg-foreground/10">
                  #{b.from}–{b.to}
                </button>
              ))}
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

/* ------------------------------- Property filters ------------------------------- */

export function PropertyFilters({ dims, trades, filters, onChange }: { dims: Dimension[]; trades: Trade[]; filters: TradeFilters; onChange: (f: TradeFilters) => void }) {
  return (
    <>
      {dims.map((d) => {
        const value = filters[d.id];
        const values = d.values(trades);
        if (!values.length) return null;
        return (
          <DropdownMenu key={d.id} modal={false}>
            <DropdownMenuTrigger asChild>
              <button type="button" className={cn(CHIP, value ? CHIP_ON : CHIP_OFF)}>
                <span className="max-w-40 truncate">{value ? d.name(value) : d.label}</span>
                <ChevronDown className="size-3.5 opacity-70" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="max-h-80 min-w-44 overflow-y-auto rounded-xl">
              <DropdownMenuLabel className="text-xs text-muted-foreground">{d.label}</DropdownMenuLabel>
              {values.map((v) => (
                <DropdownMenuItem key={v} onSelect={() => onChange({ ...filters, [d.id]: value === v ? undefined : v })} className="gap-2">
                  <Check className={cn("size-4", value === v ? "opacity-100" : "opacity-0")} />
                  {d.color && <span className="size-2 shrink-0 rounded-full" style={{ background: optionColor(d.color(v)) }} />}
                  {d.name(v)}
                </DropdownMenuItem>
              ))}
              {value && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => onChange({ ...filters, [d.id]: undefined })} className="text-muted-foreground">
                    Any {d.label.toLowerCase()}
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      })}
    </>
  );
}

export function FilterRow({ children }: { children: React.ReactNode }) {
  return (
    <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
      <ListFilter className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      {children}
    </div>
  );
}

/* ------------------------------- Active filters ------------------------------- */

export type ActiveTag = { id: string; label: string; onRemove: () => void };

/** What's narrowing the numbers right now, each removable, plus a reset */
export function ActiveFilters({ shown, inPeriod, periodText, tags, onReset, outside }: { shown: number; inPeriod: number; periodText: string; tags: ActiveTag[]; onReset: () => void; outside?: { count: number; onShowAll: () => void } | null }) {
  if (!tags.length) return null;
  return (
    <div className="space-y-2 rounded-xl border border-dashed border-[color-mix(in_oklab,var(--trade-accent)_45%,transparent)] bg-[color-mix(in_oklab,var(--trade-accent)_5%,transparent)] px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-1 text-sm">
          <span className="font-semibold tabular-nums">{shown}</span> <span className="text-muted-foreground">of {inPeriod} trades in {periodText}</span>
        </p>
        {tags.map((t) => (
          <span key={t.id} className="inline-flex h-7 items-center gap-1 rounded-full bg-card pl-3 pr-1 text-xs font-medium shadow-card">
            {t.label}
            <button type="button" onClick={t.onRemove} className="grid size-5 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={`Remove filter: ${t.label}`}>
              <X className="size-3" />
            </button>
          </span>
        ))}
        <button type="button" onClick={onReset} className="ml-auto inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
          <RotateCcw className="size-3" /> Reset filters
        </button>
      </div>
      {outside && outside.count > 0 && (
        <p className="text-xs text-muted-foreground">
          {outside.count} trade{outside.count === 1 ? "" : "s"} in this number range {outside.count === 1 ? "is" : "are"} outside {periodText}.{" "}
          <button type="button" onClick={outside.onShowAll} className="font-medium text-foreground underline underline-offset-2">
            Show all time
          </button>
        </p>
      )}
    </div>
  );
}

/* -------------------------------- Lifetime strip -------------------------------- */

/** All trades ever, untouched by any filter */
export function LifetimeStrip({ s, last }: { s: TradeStats; last: number }) {
  const items: [string, React.ReactNode][] = [
    ["Trades", <span key="n" className="tabular-nums">{s.total}</span>],
    ["Net R", <RValue key="r" r={s.netR} />],
    ["Win rate", pct(s.winRate)],
    ["Profit factor", s.profitFactor == null ? "—" : s.profitFactor === Infinity ? "∞" : s.profitFactor.toFixed(2)],
    ["Expectancy", <RValue key="e" r={s.expectancy} />],
    ["W / L / BE", <span key="w" className="tabular-nums">{s.wins} / {s.losses} / {s.be}</span>],
  ];
  return (
    <div className={cn(CARD, "flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3")}>
      <p className="flex items-center gap-1.5 text-sm font-semibold">
        <HistoryIcon className="size-4 text-muted-foreground" /> Lifetime
        {last > 0 && <span className="font-normal text-muted-foreground">· #1–#{last}</span>}
      </p>
      {items.map(([label, value]) => (
        <p key={label} className="text-sm">
          <span className="text-muted-foreground">{label}</span> <span className="font-semibold tabular-nums">{value}</span>
        </p>
      ))}
    </div>
  );
}
