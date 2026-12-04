import { format, parseISO } from "date-fns";
import { OUTCOME_META, SIDE_META } from "@/constants/trading";
import { tradeStats } from "./stats";
import type { Trade, TradeCategory, TradeConfig, TradeOption } from "@/types/trading";

/*
 * Ways to slice trades, built from the user's own categories plus a few fixed properties.
 * Used by the filter bar and the "Performance by…" breakdowns, so a new category gets both for free.
 */

export interface Dimension {
  id: string; // "outcome" | "side" | "plan" | "weekday" | "c:<category id>"
  label: string;
  /** Values of this property on a trade (option ids for categories) */
  get: (t: Trade) => string[];
  /** Readable label for a value */
  name: (v: string) => string;
  /** Colour for a value (options can have one) */
  color?: (v: string) => string | null;
  /** Every value worth offering, in the user's order */
  values: (trades: Trade[]) => string[];
  category?: TradeCategory;
}

export function optionIndex(config: TradeConfig) {
  return new Map(config.options.map((o) => [o.id, o]));
}

/** One dimension per category the user has (archived ones only while trades still use them) */
export function categoryDimensions(config: TradeConfig): Dimension[] {
  const byId = optionIndex(config);
  return config.categories.map((c) => {
    const own = config.options.filter((o) => o.categoryId === c.id);
    const ids = new Set(own.map((o) => o.id));
    return {
      id: `c:${c.id}`,
      label: c.name,
      category: c,
      get: (t: Trade) => t.optionIds.filter((id) => ids.has(id)),
      name: (v: string) => byId.get(v)?.value ?? "Removed option",
      color: (v: string) => byId.get(v)?.color ?? null,
      // Active options first (user order), then archived ones that trades still carry
      values: (trades: Trade[]) => {
        const used = new Set(trades.flatMap((t) => t.optionIds));
        return own.filter((o) => !o.archived || used.has(o.id)).map((o) => o.id);
      },
    } satisfies Dimension;
  });
}

const fixed = {
  outcome: {
    id: "outcome",
    label: "Result",
    get: (t: Trade) => [t.outcome],
    name: (v: string) => OUTCOME_META[v as Trade["outcome"]]?.label ?? v,
    values: () => ["win", "loss", "be"],
  },
  side: {
    id: "side",
    label: "Long / Short",
    get: (t: Trade) => (t.side ? [t.side] : []),
    name: (v: string) => SIDE_META[v as "long" | "short"]?.label ?? v,
    values: () => ["long", "short"],
  },
  plan: {
    id: "plan",
    label: "Followed plan",
    get: (t: Trade) => (t.followedPlan == null ? [] : [t.followedPlan ? "yes" : "no"]),
    name: (v: string) => (v === "yes" ? "Followed plan" : "Broke plan"),
    values: () => ["yes", "no"],
  },
  weekday: {
    id: "weekday",
    label: "Weekday",
    get: (t: Trade) => [format(parseISO(t.date), "EEEE")],
    name: (v: string) => v,
    values: () => ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  },
} satisfies Record<string, Dimension>;

/** Filter bar: result and side first, then the user's categories, then plan */
export function filterDimensions(config: TradeConfig): Dimension[] {
  return [fixed.outcome, fixed.side, ...categoryDimensions(config), fixed.plan];
}

/** "Performance by…" tabs: the user's categories plus long/short and weekday */
export function breakdownDimensions(config: TradeConfig): Dimension[] {
  const cats = categoryDimensions(config);
  return [...cats.slice(0, 1), fixed.side, ...cats.slice(1), fixed.weekday];
}

/* ------------------------------- Property filters ------------------------------- */

/** Chosen value per dimension id */
export type TradeFilters = Record<string, string | undefined>;

export function applyFilters(trades: Trade[], f: TradeFilters, dims: Dimension[]) {
  const active = dims.filter((d) => f[d.id]);
  if (!active.length) return trades;
  return trades.filter((t) => active.every((d) => d.get(t).includes(f[d.id]!)));
}

/* --------------------------------- Trade numbers --------------------------------- */

/** Trades #from–#to (either end open), kept or left out */
export interface NumberRange {
  from: number | null;
  to: number | null;
  exclude: boolean;
}
export const NO_RANGE: NumberRange = { from: null, to: null, exclude: false };

export const rangeActive = (r: NumberRange) => r.from != null || r.to != null;

export function inRange(seq: number, r: NumberRange) {
  if (!rangeActive(r)) return true;
  const hit = (r.from == null || seq >= r.from) && (r.to == null || seq <= r.to);
  return r.exclude ? !hit : hit;
}

export function rangeLabel(r: NumberRange) {
  const span = r.from != null && r.to != null ? `#${r.from}–#${r.to}` : r.from != null ? `#${r.from} onwards` : `up to #${r.to}`;
  return `${r.exclude ? "Excluding" : "Trades"} ${span}`;
}

/** First and last trade number in a list (for hints) */
export function seqSpan(trades: { seq: number }[]) {
  if (!trades.length) return null;
  let min = Infinity, max = -Infinity;
  for (const t of trades) {
    min = Math.min(min, t.seq);
    max = Math.max(max, t.seq);
  }
  return { min, max };
}

/* ---------------------------------- Breakdowns ---------------------------------- */

export interface GroupRow {
  key: string; // value id, or "" for "not set"
  trades: number;
  wins: number;
  losses: number;
  be: number;
  winRate: number | null;
  netR: number;
  avgR: number | null;
}

/** Performance per value of a property (a trade with 3 confluences counts once in each) */
export function breakdown(trades: Trade[], dim: Dimension): GroupRow[] {
  const groups = new Map<string, Trade[]>();
  for (const t of trades) {
    const keys = dim.get(t);
    for (const g of keys.length ? keys : [""]) groups.set(g, [...(groups.get(g) ?? []), t]);
  }
  return [...groups.entries()]
    .map(([k, ts]) => {
      const s = tradeStats(ts);
      return { key: k, trades: s.total, wins: s.wins, losses: s.losses, be: s.be, winRate: s.winRate, netR: s.netR, avgR: s.avgR };
    })
    .sort((a, b) => (a.key === "" ? 1 : b.key === "" ? -1 : b.netR - a.netR || b.trades - a.trades));
}

/* ------------------------------------ Labels ------------------------------------ */

/** The options of one category on a trade, in the user's order */
export function tradeOptions(t: Trade, categoryId: string, config: TradeConfig): TradeOption[] {
  return config.options.filter((o) => o.categoryId === categoryId && t.optionIds.includes(o.id));
}

/** Option names of the built-in category with this key ("session", "setup"…), joined */
export function keyedValue(t: Trade, key: TradeCategory["key"], config: TradeConfig) {
  const c = config.categories.find((x) => x.key === key);
  return c ? tradeOptions(t, c.id, config).map((o) => o.value).join(", ") || null : null;
}
