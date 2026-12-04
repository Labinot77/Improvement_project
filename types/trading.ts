// Trading journal (tables: trades, trade_options)

export type Outcome = "win" | "loss" | "be";
export type Side = "long" | "short";

/** Fields whose dropdown options the user manages */
export type OptionField = "session" | "daily_bias" | "entry_type" | "target" | "setup" | "confluence" | "loss_reason";

export interface Trade {
  id: string;
  date: string; // YYYY-MM-DD
  session: string | null;
  dailyBias: string | null;
  outcome: Outcome; // W / L / BE
  entryType: string | null; // EP / EEP
  side: Side | null; // L / S
  stopLoss: number | null; // pips
  resultR: number; // actual result in R
  expectedR: number | null;
  target: string | null; // targeted structure
  setup: string | null; // continuation / reversal
  confluences: string[];
  lossReason: string | null;
  followedPlan: boolean | null;
  chart1m: string | null;
  chart15m: string | null;
  chart4h: string | null;
  notes: string;
  createdAt: string;
}

export type TradeInput = Omit<Trade, "id" | "createdAt">;

export interface TradeOption {
  id: string;
  field: OptionField;
  value: string;
  position: number;
}

export type TradeOptions = Record<OptionField, TradeOption[]>;

/** Light row for month-to-month comparison */
export type TradeLite = Pick<Trade, "date" | "outcome" | "resultR">;
