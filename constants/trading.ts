import type { CategoryKey, FormSection, Outcome, Side } from "@/types/trading";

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

export const SECTION_META: Record<FormSection, { label: string; short: string }> = {
  info: { label: "Trade information", short: "Information" },
  exec: { label: "Trade execution", short: "Execution" },
  analysis: { label: "Trade analysis", short: "Analysis" },
};

/** "Losses only" etc. */
export const OUTCOME_PLURAL: Record<Outcome, string> = { win: "Wins", loss: "Losses", be: "Break-evens" };
export const SECTIONS = Object.keys(SECTION_META) as FormSection[];

/* -------------------------------- Workspaces -------------------------------- */

/** The workspace everyone starts with (existing trades were moved into it) */
export const DEFAULT_WORKSPACE_NAME = "Main Strategy";
/** Remembers the last workspace you chose (just the id; the server checks it's yours) */
export const WORKSPACE_COOKIE = "trading-workspace";
/** Suggestions for a workspace's type (any text is allowed) */
export const WORKSPACE_KINDS = ["Live", "Backtest", "Forward test", "Demo", "Experiment"];

/**
 * Starting categories, created once per workspace on its first visit (unless it copied another's). After that they're the user's own:
 * renamed, reordered, archived or joined by new ones from the options drawer. Nothing below is read again.
 */
export const DEFAULT_CATEGORIES: { key: CategoryKey; name: string; multi?: boolean; section: FormSection; outcomeOnly?: Outcome; options: string[] }[] = [
  { key: "session", name: "Session", section: "info", options: ["Morning", "Afternoon"] },
  { key: "daily_bias", name: "Daily bias", section: "info", options: ["Bullish", "Bearish", "Neutral"] },
  { key: "entry_type", name: "EP / EEP", section: "exec", options: ["EP", "EEP"] },
  { key: "target", name: "Targeted structure", section: "exec", options: ["Internal Weakness", "External Weakness"] },
  { key: "setup", name: "Direction", section: "analysis", options: ["Continuation", "Reversal"] },
  { key: "confluence", name: "Confluences", multi: true, section: "analysis", options: ["RSI Divergence", "RSI <30, >70", "NC+S", "IPH/IPL", "Sweep"] },
  { key: "loss_reason", name: "Loss reason", section: "analysis", outcomeOnly: "loss", options: ["Stop hunt", "News", "Mistake", "Premature entry"] },
];

/** Colours an option can have. Mid tones that read on both light and dark cards. */
export const OPTION_COLORS: Record<string, { label: string; value: string }> = {
  sage: { label: "Sage", value: "#6f9a5e" },
  lime: { label: "Lime", value: "#8fb83a" },
  teal: { label: "Teal", value: "#2f9c8f" },
  sky: { label: "Sky", value: "#3b9bd1" },
  blue: { label: "Blue", value: "#4a73c8" },
  violet: { label: "Violet", value: "#8a6ad1" },
  rose: { label: "Rose", value: "#d0587e" },
  red: { label: "Red", value: "#d0503f" },
  orange: { label: "Orange", value: "#de7f31" },
  amber: { label: "Amber", value: "#c89a22" },
  slate: { label: "Slate", value: "#7b8593" },
};
export const OPTION_COLOR_KEYS = Object.keys(OPTION_COLORS);
/** CSS colour for an option (its own, or the trading accent) */
export const optionColor = (key: string | null | undefined) => (key && OPTION_COLORS[key]?.value) || "var(--trade-accent)";

export const TRADING_COLOR = "var(--trade-accent)";

/** "+2.5R", "-1R", "0R" */
export function fmtR(r: number | null | undefined, digits = 2) {
  if (r == null || !Number.isFinite(r)) return "—";
  const v = Number(r.toFixed(digits));
  return `${v > 0 ? "+" : ""}${v}R`;
}
