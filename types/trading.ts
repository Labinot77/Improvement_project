// Trading journal (tables: trades, trade_categories, trade_options, trade_selections)

export type Outcome = "win" | "loss" | "be";
export type Side = "long" | "short";

/** Built-in categories have a key (used for small conveniences); categories the user adds have none */
export type CategoryKey = "session" | "daily_bias" | "entry_type" | "target" | "setup" | "confluence" | "loss_reason";
/** Where a category sits in the trade form */
export type FormSection = "info" | "exec" | "analysis";

export interface TradeCategory {
  id: string;
  key: CategoryKey | null;
  name: string;
  multi: boolean;
  section: FormSection;
  /** Only shown for trades with this outcome (e.g. loss reason) */
  outcomeOnly: Outcome | null;
  position: number;
  archived: boolean;
}

export interface TradeOption {
  id: string;
  categoryId: string;
  value: string;
  /** Palette key from OPTION_COLORS, or null for the default accent */
  color: string | null;
  position: number;
  archived: boolean;
}

/** Everything the form, filters and breakdowns need to know about the user's categories */
export interface TradeConfig {
  categories: TradeCategory[]; // sorted by position (archived included)
  options: TradeOption[]; // sorted by position (archived included)
}

export interface Trade {
  id: string;
  /** Stable trade number (#1 = first). Doesn't change when trades are edited or deleted. */
  seq: number;
  date: string; // YYYY-MM-DD
  outcome: Outcome; // W / L / BE
  side: Side | null; // L / S
  stopLoss: number | null; // pips
  resultR: number; // actual result in R
  expectedR: number | null;
  /** Chosen option ids (any category) */
  optionIds: string[];
  followedPlan: boolean | null;
  chart1m: string | null;
  chart15m: string | null;
  chart4h: string | null;
  notes: string;
  createdAt: string;
}

export type TradeInput = Omit<Trade, "id" | "seq" | "createdAt">;

/** Light row for lifetime stats, trade-number spans and month comparison */
export type TradeLite = Pick<Trade, "seq" | "date" | "outcome" | "resultR" | "expectedR" | "followedPlan" | "createdAt">;
