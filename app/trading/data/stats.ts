import { addDays, endOfMonth, format, parseISO, startOfISOWeek } from "date-fns";
import type { Trade, TradeLite } from "@/types/trading";

/*
 * Every number on the trading page comes from here, calculated from the trade rows.
 * Rules (as in the spreadsheet):
 *  - Break-even trades are counted on their own, never as wins or losses
 *  - Win rate = wins / (wins + losses), break-evens excluded
 *  - Average R = mean of the actual results of all trades (break-evens included, at their R)
 *  - Streaks follow the order trades were taken (date, then the order they were entered);
 *    a break-even neither extends nor breaks a streak
 *  - Net R = sum of all results
 */

/** Chronological order: date, then entry order */
export const byTime = <T extends Pick<Trade, "date"> & { createdAt?: string }>(a: T, b: T) =>
  a.date.localeCompare(b.date) || (a.createdAt ?? "").localeCompare(b.createdAt ?? "");

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const mean = (xs: number[]) => (xs.length ? sum(xs) / xs.length : null);
/** Avoid 0.1+0.2 artefacts in totals */
const round = (n: number) => Math.round(n * 100) / 100;

export interface TradeStats {
  total: number;
  wins: number;
  losses: number;
  be: number;
  winRate: number | null; // 0..1
  avgR: number | null;
  netR: number;
  longestWin: number;
  longestLoss: number;
  profitFactor: number | null; // Infinity when there are wins and no losses
  avgWin: number | null;
  avgLoss: number | null;
  expectancy: number | null; // per decided trade (break-evens excluded, like win rate): winRate × avgWin + (1 − winRate) × avgLoss
  tradingDays: number;
  perDay: number | null;
  avgExpected: number | null;
  /** Share of planned R captured on winners (actual / expected) */
  captured: number | null;
  followedPlan: { yes: number; no: number };
}

export function tradeStats(trades: (Pick<Trade, "date" | "outcome" | "resultR"> & Partial<Pick<Trade, "expectedR" | "followedPlan" | "createdAt">>)[]): TradeStats {
  const ordered = [...trades].sort(byTime);
  const wins = ordered.filter((t) => t.outcome === "win");
  const losses = ordered.filter((t) => t.outcome === "loss");
  const be = ordered.length - wins.length - losses.length;

  let longestWin = 0, longestLoss = 0, w = 0, l = 0;
  for (const t of ordered) {
    if (t.outcome === "win") {
      w++;
      l = 0;
    } else if (t.outcome === "loss") {
      l++;
      w = 0;
    }
    longestWin = Math.max(longestWin, w);
    longestLoss = Math.max(longestLoss, l);
  }

  const grossWin = sum(wins.map((t) => t.resultR));
  const grossLoss = Math.abs(sum(losses.map((t) => t.resultR)));
  const decided = wins.length + losses.length;
  const winRate = decided ? wins.length / decided : null;
  const avgWin = mean(wins.map((t) => t.resultR));
  const avgLoss = mean(losses.map((t) => t.resultR));
  const days = new Set(ordered.map((t) => t.date)).size;
  const withExpected = ordered.filter((t) => t.expectedR != null && t.expectedR > 0);
  const winsWithExpected = wins.filter((t) => t.expectedR != null && t.expectedR > 0);

  return {
    total: ordered.length,
    wins: wins.length,
    losses: losses.length,
    be,
    winRate,
    avgR: ordered.length ? round(mean(ordered.map((t) => t.resultR))!) : null,
    netR: round(sum(ordered.map((t) => t.resultR))),
    longestWin,
    longestLoss,
    profitFactor: grossLoss > 0 ? round(grossWin / grossLoss) : grossWin > 0 ? Infinity : null,
    avgWin: avgWin == null ? null : round(avgWin),
    avgLoss: avgLoss == null ? null : round(avgLoss),
    expectancy: winRate == null ? null : round(winRate * (avgWin ?? 0) + (1 - winRate) * (avgLoss ?? 0)),
    tradingDays: days,
    perDay: days ? round(ordered.length / days) : null,
    avgExpected: withExpected.length ? round(mean(withExpected.map((t) => t.expectedR!))!) : null,
    captured: winsWithExpected.length ? round(sum(winsWithExpected.map((t) => t.resultR)) / sum(winsWithExpected.map((t) => t.expectedR!))) : null,
    followedPlan: { yes: ordered.filter((t) => t.followedPlan === true).length, no: ordered.filter((t) => t.followedPlan === false).length },
  };
}

/* --------------------------- Weeks and months ----------------------------- */

export interface WeekRow {
  index: number; // Week 1, 2…
  from: string; // first day inside the month
  to: string;
  trades: number;
  wins: number;
  losses: number;
  be: number;
  netR: number;
}

/** Monday–Sunday weeks of a month (clipped to the month), with their trades */
export function weeksOfMonth(month: string /* YYYY-MM */, trades: Pick<Trade, "date" | "outcome" | "resultR">[]): WeekRow[] {
  const first = parseISO(`${month}-01`);
  const last = endOfMonth(first);
  const rows: WeekRow[] = [];
  for (let start = startOfISOWeek(first), i = 1; start <= last; start = addDays(start, 7), i++) {
    const from = format(start < first ? first : start, "yyyy-MM-dd");
    const endDay = addDays(start, 6);
    const to = format(endDay > last ? last : endDay, "yyyy-MM-dd");
    const ts = trades.filter((t) => t.date >= from && t.date <= to);
    rows.push({
      index: i,
      from,
      to,
      trades: ts.length,
      wins: ts.filter((t) => t.outcome === "win").length,
      losses: ts.filter((t) => t.outcome === "loss").length,
      be: ts.filter((t) => t.outcome === "be").length,
      netR: round(sum(ts.map((t) => t.resultR))),
    });
  }
  return rows;
}

export interface MonthRow {
  month: string; // YYYY-MM
  trades: number;
  wins: number;
  losses: number;
  be: number;
  winRate: number | null;
  netR: number;
}

/** One row per month between from and to (inclusive), empty months included */
export function monthsBetween(fromMonth: string, toMonth: string, trades: TradeLite[]): MonthRow[] {
  const rows: MonthRow[] = [];
  let d = parseISO(`${fromMonth}-01`);
  const end = parseISO(`${toMonth}-01`);
  for (let guard = 0; d <= end && guard < 600; guard++) {
    const m = format(d, "yyyy-MM");
    const ts = trades.filter((t) => t.date.startsWith(m));
    const w = ts.filter((t) => t.outcome === "win").length;
    const l = ts.filter((t) => t.outcome === "loss").length;
    rows.push({ month: m, trades: ts.length, wins: w, losses: l, be: ts.length - w - l, winRate: w + l ? w / (w + l) : null, netR: round(sum(ts.map((t) => t.resultR))) });
    d = parseISO(`${format(addDays(endOfMonth(d), 1), "yyyy-MM")}-01`);
  }
  return rows;
}

/** Running total of R, trade by trade, starting from zero for whatever set it's given */
export function equityCurve(trades: Pick<Trade, "seq" | "date" | "resultR" | "createdAt">[]) {
  let acc = 0;
  return [...trades].sort(byTime).map((t, i) => {
    acc = round(acc + t.resultR);
    return { i: i + 1, seq: t.seq, date: t.date, r: t.resultR, total: acc };
  });
}

/** Days of a Monday–Sunday week, with their trades */
export function daysOfWeek(monday: string, trades: Pick<Trade, "date" | "outcome" | "resultR">[]) {
  return Array.from({ length: 7 }, (_, i) => {
    const day = format(addDays(parseISO(monday), i), "yyyy-MM-dd");
    const ts = trades.filter((t) => t.date === day);
    return {
      day,
      trades: ts.length,
      wins: ts.filter((t) => t.outcome === "win").length,
      losses: ts.filter((t) => t.outcome === "loss").length,
      be: ts.filter((t) => t.outcome === "be").length,
      netR: round(sum(ts.map((t) => t.resultR))),
    };
  });
}
export type DayRow = ReturnType<typeof daysOfWeek>[number];
