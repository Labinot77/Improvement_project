import { addDays, endOfMonth, format, parseISO, startOfISOWeek } from "date-fns";
import type { OptionField, Trade, TradeLite } from "@/types/trading";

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
  expectancy: number | null; // per trade, from win rate and average win / loss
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

/* ------------------------------- Breakdowns ------------------------------- */

export interface GroupRow {
  key: string;
  trades: number;
  wins: number;
  losses: number;
  be: number;
  winRate: number | null;
  netR: number;
  avgR: number | null;
}

/** Performance per value of a property (a trade with 3 confluences counts once in each) */
export function breakdown(trades: Trade[], key: (t: Trade) => string | string[] | null | undefined): GroupRow[] {
  const groups = new Map<string, Trade[]>();
  for (const t of trades) {
    const k = key(t);
    const keys = (Array.isArray(k) ? k : [k]).filter((x): x is string => !!x);
    for (const g of keys.length ? keys : ["—"]) groups.set(g, [...(groups.get(g) ?? []), t]);
  }
  return [...groups.entries()]
    .map(([k, ts]) => {
      const s = tradeStats(ts);
      return { key: k, trades: s.total, wins: s.wins, losses: s.losses, be: s.be, winRate: s.winRate, netR: s.netR, avgR: s.avgR };
    })
    .sort((a, b) => (a.key === "—" ? 1 : b.key === "—" ? -1 : b.netR - a.netR || b.trades - a.trades));
}

export const BREAKDOWNS: { id: string; label: string; key: (t: Trade) => string | string[] | null }[] = [
  { id: "session", label: "Session", key: (t) => t.session },
  { id: "side", label: "Long / Short", key: (t) => (t.side ? (t.side === "long" ? "Long" : "Short") : null) },
  { id: "setup", label: "Setup", key: (t) => t.setup },
  { id: "confluence", label: "Confluence", key: (t) => t.confluences },
  { id: "bias", label: "Daily bias", key: (t) => t.dailyBias },
  { id: "target", label: "Target", key: (t) => t.target },
  { id: "entry", label: "EP / EEP", key: (t) => t.entryType },
  { id: "weekday", label: "Weekday", key: (t) => format(parseISO(t.date), "EEEE") },
];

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

/** Running total of R, trade by trade (equity curve) */
export function equityCurve(trades: Trade[]) {
  let acc = 0;
  return [...trades].sort(byTime).map((t, i) => {
    acc = round(acc + t.resultR);
    return { n: i + 1, date: t.date, r: t.resultR, total: acc };
  });
}

/* --------------------------------- Filters -------------------------------- */

export interface TradeFilters {
  outcome?: string;
  side?: string;
  session?: string;
  setup?: string;
  bias?: string;
  confluence?: string;
  target?: string;
  entry?: string;
  plan?: string; // "yes" | "no"
}

export const FILTER_KEYS: { id: keyof TradeFilters; label: string; field?: OptionField; get: (t: Trade) => string | string[] | null }[] = [
  { id: "outcome", label: "Result", get: (t) => t.outcome },
  { id: "side", label: "Long / Short", get: (t) => t.side },
  { id: "session", label: "Session", field: "session", get: (t) => t.session },
  { id: "bias", label: "Daily bias", field: "daily_bias", get: (t) => t.dailyBias },
  { id: "setup", label: "Direction", field: "setup", get: (t) => t.setup },
  { id: "confluence", label: "Confluence", field: "confluence", get: (t) => t.confluences },
  { id: "target", label: "Target", field: "target", get: (t) => t.target },
  { id: "entry", label: "EP / EEP", field: "entry_type", get: (t) => t.entryType },
  { id: "plan", label: "Followed plan", get: (t) => (t.followedPlan == null ? null : t.followedPlan ? "yes" : "no") },
];

export function applyFilters(trades: Trade[], f: TradeFilters) {
  const active = FILTER_KEYS.filter((k) => f[k.id]);
  if (!active.length) return trades;
  return trades.filter((t) =>
    active.every((k) => {
      const v = k.get(t);
      return Array.isArray(v) ? v.includes(f[k.id]!) : v === f[k.id];
    }),
  );
}
