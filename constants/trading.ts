import type { OptionField, Outcome, Side } from "@/types/trading";

export const OUTCOME_META: Record<Outcome, { label: string; short: string; color: string }> = {
  win: { label: "Win", short: "W", color: "var(--trade-win)" },
  loss: { label: "Loss", short: "L", color: "var(--trade-loss)" },
  be: { label: "Break even", short: "BE", color: "var(--trade-be)" },
};
export const OUTCOMES = Object.keys(OUTCOME_META) as Outcome[];

export const SIDE_META: Record<Side, { label: string; short: string }> = {
  long: { label: "Long", short: "L" },
  short: { label: "Short", short: "S" },
};

/** Editable dropdowns: label + the starting options (seeded once per user, then fully theirs) */
export const OPTION_FIELDS: Record<OptionField, { label: string; plural: string; multi?: boolean; defaults: string[] }> = {
  session: { label: "Session", plural: "Sessions", defaults: ["Morning", "Afternoon"] },
  daily_bias: { label: "Daily bias", plural: "Daily biases", defaults: ["Bullish", "Bearish", "Neutral"] },
  entry_type: { label: "EP / EEP", plural: "Entry types", defaults: ["EP", "EEP"] },
  target: { label: "Targeted structure", plural: "Targeted structures", defaults: ["Internal Weakness", "External Weakness"] },
  setup: { label: "Direction", plural: "Directions (setups)", defaults: ["Continuation", "Reversal"] },
  confluence: { label: "Confluence", plural: "Confluences", multi: true, defaults: ["RSI Divergence", "RSI <30, >70", "NC+S", "IPH/IPL", "Sweep"] },
  loss_reason: { label: "Loss", plural: "Loss reasons", defaults: ["Stop hunt", "News", "Mistake", "Premature entry"] },
};
export const OPTION_FIELD_KEYS = Object.keys(OPTION_FIELDS) as OptionField[];

export const TRADING_COLOR = "var(--trade-accent)";

/** "+2.5R", "-1R", "0R" */
export function fmtR(r: number | null | undefined, digits = 2) {
  if (r == null || !Number.isFinite(r)) return "—";
  const v = Number(r.toFixed(digits));
  return `${v > 0 ? "+" : ""}${v}R`;
}
