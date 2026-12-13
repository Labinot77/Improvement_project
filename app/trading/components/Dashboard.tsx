"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ReferenceLine, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { useReducedMotionPref } from "@/lib/motionPref";
import { AXIS_TICK, CARD, GRID_STROKE } from "@/constants/ui";
import { fmtR, optionColor } from "@/constants/trading";
import { equityCurve, type DayRow, type MonthRow, type TradeStats, type WeekRow } from "@/app/trading/data/stats";
import { breakdown, type Dimension } from "@/app/trading/data/filters";
import { cn } from "@/lib/utils";
import { RValue, pct } from "./ui";
import type { Trade } from "@/types/trading";

const PF = (v: number | null) => (v == null ? "—" : v === Infinity ? "∞" : v.toFixed(2));

/* ------------------------------- Stat tiles ------------------------------- */

/** The spreadsheet's numbers first, then the extra ones */
export function StatGrid({ s }: { s: TradeStats }) {
  const main: { label: string; value: React.ReactNode; hint?: string; tone?: string }[] = [
    { label: "Net R", value: <RValue r={s.netR} />, hint: `${s.total} trade${s.total === 1 ? "" : "s"}` },
    { label: "Win rate", value: pct(s.winRate), hint: "Wins ÷ (wins + losses)" },
    { label: "Wins", value: s.wins, tone: "var(--trade-win)" },
    { label: "Losses", value: s.losses, tone: "var(--trade-loss)" },
    { label: "Break even", value: s.be, tone: "var(--trade-be)" },
    { label: "Average R", value: <RValue r={s.avgR} />, hint: "Per trade, actual results" },
    { label: "Longest W streak", value: s.longestWin, hint: s.longestWin ? "wins in a row" : undefined },
    { label: "Longest L streak", value: s.longestLoss, hint: s.longestLoss ? "losses in a row" : undefined },
  ];
  const extra: { label: string; value: React.ReactNode; hint?: string }[] = [
    { label: "Profit factor", value: PF(s.profitFactor), hint: "R won ÷ R lost" },
    { label: "Expectancy", value: <RValue r={s.expectancy} />, hint: "Per win or loss (break-evens left out)" },
    { label: "Avg win", value: <RValue r={s.avgWin} /> },
    { label: "Avg loss", value: <RValue r={s.avgLoss} /> },
    { label: "Avg expected RR", value: s.avgExpected == null ? "—" : `${s.avgExpected}RR`, hint: s.captured == null ? undefined : `${Math.round(s.captured * 100)}% captured on wins` },
    { label: "Trades per day", value: s.perDay ?? "—", hint: s.tradingDays ? `${s.tradingDays} trading day${s.tradingDays === 1 ? "" : "s"}` : undefined },
    {
      label: "Followed plan",
      value: s.followedPlan.yes + s.followedPlan.no ? pct(s.followedPlan.yes / (s.followedPlan.yes + s.followedPlan.no)) : "—",
      hint: s.followedPlan.yes + s.followedPlan.no ? `${s.followedPlan.yes} of ${s.followedPlan.yes + s.followedPlan.no} rated` : "Rate trades in the form",
    },
  ];
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 2xl:grid-cols-8">
        {main.map((m) => (
          <div key={m.label} className={cn(CARD, "min-w-0 p-4")}>
            <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
              {m.tone && <span className="size-1.5 shrink-0 rounded-full" style={{ background: m.tone }} />}
              {m.label}
            </p>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums leading-tight">{m.value}</p>
            {m.hint && <p className="mt-0.5 truncate text-2xs text-muted-foreground">{m.hint}</p>}
          </div>
        ))}
      </div>
      <div className={cn(CARD, "grid grid-cols-2 gap-x-4 gap-y-4 p-4 sm:grid-cols-4 xl:grid-cols-7")}>
        {extra.map((m) => (
          <div key={m.label} className="min-w-0">
            <p className="truncate text-xs text-muted-foreground">{m.label}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums leading-tight">{m.value}</p>
            {m.hint && <p className="mt-0.5 truncate text-2xs text-muted-foreground">{m.hint}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------ Equity curve ------------------------------ */

const equityConfig = { total: { label: "Net R", color: "var(--trade-accent)" } } satisfies ChartConfig;

export function EquityChart({ trades, subtitle }: { trades: Trade[]; subtitle?: string }) {
  const animate = !useReducedMotionPref();
  const curve = equityCurve(trades);
  const data = [{ i: 0, seq: 0, date: "", r: 0, total: 0, label: "Start" }, ...curve.map((p) => ({ ...p, label: `#${p.seq}` }))];
  const last = data.at(-1)!;
  const up = last.total >= 0;
  const peak = Math.max(0, ...curve.map((p) => p.total));
  // Deepest fall from a running high, in R
  let high = 0, drawdown = 0;
  for (const p of curve) {
    high = Math.max(high, p.total);
    drawdown = Math.min(drawdown, p.total - high);
  }
  return (
    <section className={cn(CARD, "p-5 sm:p-6")}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg font-semibold">Equity curve</h2>
        {curve.length > 0 && (
          <p className="text-sm text-muted-foreground">
            <RValue r={last.total} className="font-semibold" /> · peak {fmtR(Math.round(peak * 100) / 100)} · max drawdown {fmtR(Math.round(drawdown * 100) / 100)}
          </p>
        )}
      </div>
      <p className="mt-0.5 text-sm text-muted-foreground">{subtitle ?? "Running total of R, trade by trade"}</p>
      {trades.length < 2 ? (
        <p className="mt-6 rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">{trades.length ? "One trade so far. The curve starts with the second." : "No trades to draw."}</p>
      ) : (
        <ChartContainer config={equityConfig} className="mt-4 h-56 w-full">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
            <defs>
              <linearGradient id="eqFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={up ? "var(--trade-win)" : "var(--trade-loss)"} stopOpacity={0.28} />
                <stop offset="100%" stopColor={up ? "var(--trade-win)" : "var(--trade-loss)"} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={GRID_STROKE} strokeDasharray="3 3" />
            <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} minTickGap={24} />
            <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}R`} width={48} />
            <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeOpacity={0.5} />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  hideIndicator
                  labelFormatter={(_, p) => {
                    const row = p?.[0]?.payload as (typeof data)[number] | undefined;
                    return row?.date ? `Trade #${row.seq} · ${format(parseISO(row.date), "d MMM yyyy")} · ${fmtR(row.r)}` : "Start (0R)";
                  }}
                  formatter={(v) => `Total ${fmtR(Number(v))}`}
                />
              }
            />
            <Area isAnimationActive={animate} type="monotone" dataKey="total" stroke={up ? "var(--trade-win)" : "var(--trade-loss)"} strokeWidth={2} fill="url(#eqFill)" />
          </AreaChart>
        </ChartContainer>
      )}
    </section>
  );
}

/* ------------------------------- Daily returns ------------------------------- */

/** Monday to Sunday for day and week views. Tapping a day opens it. */
export function DailyReturns({ days, active, onPick }: { days: DayRow[]; active?: string; onPick: (day: string) => void }) {
  const max = Math.max(1, ...days.map((d) => Math.abs(d.netR)));
  const total = days.reduce((a, d) => a + d.netR, 0);
  return (
    <section className={cn(CARD, "p-5 sm:p-6")}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold">Daily return</h2>
        <span className="text-sm text-muted-foreground">
          Week <RValue r={Math.round(total * 100) / 100} className="font-semibold" />
        </span>
      </div>
      <p className="mt-0.5 text-sm text-muted-foreground">Tap a day to look at it on its own.</p>
      <ul className="mt-4 space-y-1">
        {days.map((d) => {
          const on = active === d.day;
          return (
            <li key={d.day}>
              <button
                type="button"
                onClick={() => onPick(d.day)}
                aria-current={on ? "date" : undefined}
                className={cn("grid w-full grid-cols-[4.25rem_minmax(0,1fr)_4.25rem] items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted/60", on && "bg-muted")}
              >
                <span>
                  <span className="block text-sm font-medium">{format(parseISO(d.day), "EEE")}</span>
                  <span className="block text-2xs text-muted-foreground">{format(parseISO(d.day), "d MMM")}</span>
                </span>
                <span className="min-w-0">
                  <span className="relative block h-2 rounded-full bg-foreground/[0.06]">
                    <span className="absolute inset-y-0 left-1/2 w-px bg-border" />
                    {d.netR !== 0 && (
                      <span
                        className="absolute inset-y-0 rounded-full"
                        style={{ width: `${(Math.abs(d.netR) / max) * 50}%`, [d.netR > 0 ? "left" : "right"]: "50%", background: d.netR > 0 ? "var(--trade-win)" : "var(--trade-loss)" }}
                      />
                    )}
                  </span>
                  <span className="mt-1 block truncate text-2xs text-muted-foreground">{d.trades ? `${d.trades} trade${d.trades === 1 ? "" : "s"} · ${d.wins}W ${d.losses}L ${d.be}BE` : "No trades"}</span>
                </span>
                <RValue r={d.netR} className="text-right text-sm font-semibold" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ------------------------------ Weekly returns ------------------------------ */

export function WeeklyReturns({ weeks, onPick, active }: { weeks: WeekRow[]; onPick: (w: WeekRow | null) => void; active: number | null }) {
  const max = Math.max(1, ...weeks.map((w) => Math.abs(w.netR)));
  const total = weeks.reduce((a, w) => a + w.netR, 0);
  return (
    <section className={cn(CARD, "p-5 sm:p-6")}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold">Weekly return</h2>
        <span className="text-sm text-muted-foreground">
          Month <RValue r={Math.round(total * 100) / 100} className="font-semibold" />
        </span>
      </div>
      <p className="mt-0.5 text-sm text-muted-foreground">Monday to Sunday. Tap a week to show only its trades.</p>
      <ul className="mt-4 space-y-1">
        {weeks.map((w) => {
          const on = active === w.index;
          return (
            <li key={w.index}>
              <button
                type="button"
                onClick={() => onPick(on ? null : w)}
                aria-pressed={on}
                className={cn("grid w-full grid-cols-[4.25rem_minmax(0,1fr)_4.25rem] items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted/60", on && "bg-muted")}
              >
                <span>
                  <span className="block text-sm font-medium">Week {w.index}</span>
                  <span className="block text-2xs text-muted-foreground">
                    {format(parseISO(w.from), "d")}–{format(parseISO(w.to), "d MMM")}
                  </span>
                </span>
                <span className="min-w-0">
                  {/* Bar grows from the middle: right for gains, left for losses */}
                  <span className="relative block h-2 rounded-full bg-foreground/[0.06]">
                    <span className="absolute inset-y-0 left-1/2 w-px bg-border" />
                    {w.netR !== 0 && (
                      <span
                        className="absolute inset-y-0 rounded-full"
                        style={{
                          width: `${(Math.abs(w.netR) / max) * 50}%`,
                          [w.netR > 0 ? "left" : "right"]: "50%",
                          background: w.netR > 0 ? "var(--trade-win)" : "var(--trade-loss)",
                        }}
                      />
                    )}
                  </span>
                  <span className="mt-1 block truncate text-2xs text-muted-foreground">
                    {w.trades ? `${w.trades} trade${w.trades === 1 ? "" : "s"} · ${w.wins}W ${w.losses}L ${w.be}BE` : "No trades"}
                  </span>
                </span>
                <RValue r={w.netR} className="text-right text-sm font-semibold" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ----------------------------- Month comparison ----------------------------- */

const monthConfig = { netR: { label: "Net R", color: "var(--trade-accent)" } } satisfies ChartConfig;

export function MonthCompare({ rows, current, onPick, title = "Month by month" }: { rows: MonthRow[]; current?: string; onPick: (month: string) => void; title?: string }) {
  const animate = !useReducedMotionPref();
  const data = rows.map((r) => ({ ...r, label: format(parseISO(`${r.month}-01`), rows.length > 12 ? "MMM yy" : "MMM") }));
  const traded = rows.filter((r) => r.trades);
  const best = traded.length ? traded.reduce((a, b) => (b.netR > a.netR ? b : a)) : null;
  return (
    <section className={cn(CARD, "p-5 sm:p-6")}>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">
        {best ? (
          <>
            Best: {format(parseISO(`${best.month}-01`), "MMMM yyyy")} (<RValue r={best.netR} />) · tap a bar to open the month
          </>
        ) : (
          "No trades in these months yet"
        )}
      </p>
      <ChartContainer config={monthConfig} className="mt-4 h-52 w-full">
        <BarChart data={data} margin={{ top: 8, right: 4, left: -18, bottom: 0 }} onClick={(e) => e?.activeLabel && onPick(data[e.activeTooltipIndex as number]?.month ?? "")}>
          <CartesianGrid vertical={false} stroke={GRID_STROKE} strokeDasharray="3 3" />
          <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={8} />
          <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}R`} width={48} />
          <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeOpacity={0.5} />
          <ChartTooltip
            cursor={{ fill: "color-mix(in oklab, var(--foreground) 5%, transparent)" }}
            content={
              <ChartTooltipContent
                hideIndicator
                labelFormatter={(_, p) => {
                  const r = p?.[0]?.payload as MonthRow | undefined;
                  return r ? `${format(parseISO(`${r.month}-01`), "MMMM yyyy")} · ${r.trades} trade${r.trades === 1 ? "" : "s"} · ${pct(r.winRate)} win rate` : "";
                }}
                formatter={(v) => fmtR(Number(v))}
              />
            }
          />
          <Bar isAnimationActive={animate} dataKey="netR" radius={[4, 4, 4, 4]} maxBarSize={36} className="cursor-pointer">
            {data.map((d) => (
              <Cell key={d.month} fill={d.netR >= 0 ? "var(--trade-win)" : "var(--trade-loss)"} fillOpacity={current && d.month !== current ? 0.45 : 1} />
            ))}
          </Bar>
        </BarChart>
      </ChartContainer>
    </section>
  );
}

/* -------------------------------- Breakdowns -------------------------------- */

/** Which sessions / setups / confluences (or any category) make or lose the most R */
export function Breakdowns({ trades, dims }: { trades: Trade[]; dims: Dimension[] }) {
  const [tab, setTab] = useState(dims[0]?.id);
  const b = dims.find((x) => x.id === tab) ?? dims[0];
  if (!b) return null;
  const rows = breakdown(trades, b);
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.netR)));
  return (
    <section className={cn(CARD, "p-5 sm:p-6")}>
      <h2 className="text-lg font-semibold">Performance by…</h2>
      <div role="tablist" aria-label="Group by" className="-mx-1 mt-3 flex gap-1 overflow-x-auto px-1 pb-1">
        {dims.map((x) => (
          <button
            key={x.id}
            role="tab"
            type="button"
            aria-selected={b.id === x.id}
            onClick={() => setTab(x.id)}
            className={cn("h-8 shrink-0 rounded-lg px-3 text-sm transition-colors", b.id === x.id ? "bg-foreground text-background" : "bg-muted text-muted-foreground hover:text-foreground")}
          >
            {x.label}
          </button>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No trades to compare.</p>
      ) : (
        <div className="mt-3">
          <div className="grid grid-cols-[minmax(0,1fr)_3rem_3.75rem_4.25rem] gap-3 px-2 pb-1.5 text-2xs font-medium text-muted-foreground">
            <span>{b.label}</span>
            <span className="text-right">Trades</span>
            <span className="text-right">Win rate</span>
            <span className="text-right">Net R</span>
          </div>
          <ul className="divide-y divide-border">
            {rows.map((r) => (
              <li key={r.key} className="grid grid-cols-[minmax(0,1fr)_3rem_3.75rem_4.25rem] items-center gap-3 px-2 py-2.5">
                <span className="min-w-0">
                  <span className={cn("flex items-center gap-1.5 truncate text-sm font-medium", r.key === "" && "text-muted-foreground")}>
                    {b.color?.(r.key) && <span className="size-2 shrink-0 rounded-full" style={{ background: optionColor(b.color(r.key)) }} />}
                    <span className="truncate">{r.key === "" ? "Not set" : b.name(r.key)}</span>
                  </span>
                  <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-foreground/[0.06]">
                    <span className="block h-full rounded-full" style={{ width: `${(Math.abs(r.netR) / max) * 100}%`, background: r.netR >= 0 ? "var(--trade-win)" : "var(--trade-loss)" }} />
                  </span>
                </span>
                <span className="text-right text-sm tabular-nums">{r.trades}</span>
                <span className="text-right text-sm tabular-nums">{pct(r.winRate)}</span>
                <RValue r={r.netR} className="text-right text-sm font-semibold" />
              </li>
            ))}
          </ul>
          {b.category?.multi && <p className="mt-2 text-2xs text-muted-foreground">A trade with several {b.label.toLowerCase()} counts once under each.</p>}
        </div>
      )}
    </section>
  );
}
