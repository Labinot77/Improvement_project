import type { Outcome, Trade, TradeCategory, TradeOption, TradeWorkspace } from "@/types/trading";

/*
 * Export of selected trades for analysis elsewhere (spreadsheets, AI assistants).
 *
 * Only what the journal actually records is exported: no prices, times, sizes, fees or money
 * P&L exist in this data model, so none appear, and nothing is estimated. Results are in R
 * (multiples of the risk taken on the trade), as entered.
 *
 *   CSV   one row per trade, plain column names, UTF-8 (with a byte-order mark so Excel reads
 *         accents), RFC 4180 quoting (commas, quotes, line breaks in notes), CRLF line ends,
 *         empty cell = no value, dates YYYY-MM-DD, timestamps ISO 8601 UTC, numbers as stored.
 *   JSON  { export: {…metadata, field descriptions}, trades: [ {…}, … ] } with real types:
 *         numbers, booleans, null for "not recorded", arrays for multi-choice properties.
 *
 * This module is pure (no I/O): the server action loads the records and calls it, and the
 * drawer uses the field catalogue to offer choices.
 */

export type ExportFormat = "csv" | "json";

export type FieldGroup = "identity" | "execution" | "result" | "calculated" | "properties" | "notes" | "charts";

export type ExportField = {
  /** Column name (CSV) / key (JSON) */
  key: string;
  group: FieldGroup;
  label: string;
  description: string;
  /** Always exported: without these a row can't be identified or ordered */
  required?: boolean;
  /** For property fields: the category it reads */
  categoryId?: string;
  /** Property allows several choices (a list in JSON) */
  multi?: boolean;
};

export const GROUPS: { id: FieldGroup; label: string; hint: string }[] = [
  { id: "identity", label: "Trade", hint: "ID, number, date, workspace" },
  { id: "execution", label: "Execution", hint: "Direction and stop loss" },
  { id: "result", label: "Result", hint: "Outcome, R result, expected R, plan" },
  { id: "calculated", label: "Calculated", hint: "Derived from the recorded values" },
  { id: "properties", label: "Strategy & setup", hint: "Your trade properties" },
  { id: "notes", label: "Notes", hint: "Your written notes, exactly as entered" },
  { id: "charts", label: "Charts", hint: "Screenshot links per timeframe" },
];

const BASE: ExportField[] = [
  { key: "trade_id", group: "identity", label: "Trade ID", description: "Unique, permanent identifier of the trade record.", required: true },
  { key: "trade_number", group: "identity", label: "Trade #", description: "The trade's number in its workspace (#1 = first trade). Stable: edits and deletions don't renumber.", required: true },
  { key: "date", group: "identity", label: "Date", description: "Trading day, YYYY-MM-DD.", required: true },
  { key: "weekday", group: "identity", label: "Weekday", description: "Day of the week of the trade date." },
  { key: "workspace", group: "identity", label: "Workspace", description: "The journal workspace (strategy/dataset) the trade belongs to." },
  { key: "side", group: "execution", label: "Direction", description: "long or short. Empty/null if not recorded." },
  { key: "stop_loss_pips", group: "execution", label: "Stop loss (pips)", description: "Stop-loss distance in pips. Empty/null if not recorded." },
  { key: "outcome", group: "result", label: "Outcome", description: "win, loss or breakeven." },
  { key: "result_r", group: "result", label: "Result (R)", description: "Actual result in R, i.e. multiples of the amount risked on the trade. +2 = made twice the risk; -1 = lost the full risk; 0 = break even." },
  { key: "expected_r", group: "result", label: "Expected R", description: "Planned reward-to-risk at entry (target distance / stop distance). Empty/null if not recorded." },
  { key: "followed_plan", group: "result", label: "Followed plan", description: "Whether the trade followed the trading plan (true/false). Empty/null if not recorded." },
  { key: "result_vs_expected", group: "calculated", label: "Result ÷ expected", description: "result_r divided by expected_r: the share of the planned reward actually captured (1 = full target, 0.5 = half). Only when expected_r is above 0; otherwise empty/null." },
  { key: "cumulative_r", group: "calculated", label: "Cumulative R", description: "Running total of result_r across the exported trades in date order (not the whole account history)." },
  { key: "notes", group: "notes", label: "Notes", description: "The trader's own notes for the trade, verbatim." },
  { key: "chart_4h", group: "charts", label: "4H chart", description: "Link to the 4-hour chart screenshot." },
  { key: "chart_15m", group: "charts", label: "15M chart", description: "Link to the 15-minute chart screenshot." },
  { key: "chart_1m", group: "charts", label: "1M chart", description: "Link to the 1-minute chart screenshot." },
  { key: "recorded_at", group: "identity", label: "Recorded at", description: "When the trade was entered in the journal (ISO 8601, UTC). Not the execution time." },
];

/** Plain key for a property column, from its name ("Daily bias" → "daily_bias") */
const propertyKey = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "") || "property";

/** Every field that can be exported for these categories (properties: one field each) */
export function exportFields(categories: TradeCategory[]): ExportField[] {
  const taken = new Set(BASE.map((f) => f.key));
  const props: ExportField[] = categories.map((c) => {
    let key = propertyKey(c.name);
    while (taken.has(key)) key = `${key}_property`;
    taken.add(key);
    return {
      key,
      group: "properties",
      label: c.name,
      categoryId: c.id,
      multi: c.multi,
      description: `Trade property "${c.name}" (${c.multi ? "several choices possible; a list" : "one choice"}${c.outcomeOnly ? `, only recorded for ${OUTCOME_WORD[c.outcomeOnly]} trades` : ""}). Empty/null if not set.`,
    };
  });
  // Order: identity, execution, result, calculated, properties, notes, charts
  const order = GROUPS.map((g) => g.id);
  return [...BASE, ...props].sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
}

const OUTCOME_WORD: Record<Outcome, string> = { win: "win", loss: "loss", be: "breakeven" };
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Workspace name for a file name: "Main Strategy" → "main-strategy" */
export const slug = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "workspace";

export function exportFileName(workspace: Pick<TradeWorkspace, "name">, format: ExportFormat, day: string) {
  return `trades_${slug(workspace.name)}_${day}.${format}`;
}

type Value = string | number | boolean | null | string[];

/** One trade as typed values, for the chosen fields (chronological index for cumulative R) */
function values(t: Trade, fields: ExportField[], ctx: { workspace: string; options: Map<string, TradeOption>; cumulative: number }): Record<string, Value> {
  const out: Record<string, Value> = {};
  for (const f of fields) {
    switch (f.key) {
      case "trade_id": out[f.key] = t.id; break;
      case "trade_number": out[f.key] = t.seq; break;
      case "date": out[f.key] = t.date; break;
      case "weekday": out[f.key] = WEEKDAYS[new Date(`${t.date}T12:00:00Z`).getUTCDay()]; break;
      case "workspace": out[f.key] = ctx.workspace; break;
      case "side": out[f.key] = t.side; break;
      case "stop_loss_pips": out[f.key] = t.stopLoss; break;
      case "outcome": out[f.key] = OUTCOME_WORD[t.outcome]; break;
      case "result_r": out[f.key] = t.resultR; break;
      case "expected_r": out[f.key] = t.expectedR; break;
      case "followed_plan": out[f.key] = t.followedPlan; break;
      case "result_vs_expected": out[f.key] = t.expectedR != null && t.expectedR > 0 ? round(t.resultR / t.expectedR) : null; break;
      case "cumulative_r": out[f.key] = round(ctx.cumulative); break;
      case "notes": out[f.key] = t.notes ? t.notes : null; break;
      case "chart_4h": out[f.key] = t.chart4h; break;
      case "chart_15m": out[f.key] = t.chart15m; break;
      case "chart_1m": out[f.key] = t.chart1m; break;
      case "recorded_at": out[f.key] = new Date(t.createdAt).toISOString(); break;
      default:
        if (f.categoryId) {
          const chosen = t.optionIds.map((id) => ctx.options.get(id)).filter((o): o is TradeOption => o?.categoryId === f.categoryId).map((o) => o.value);
          // A list for multi-choice properties, the single value for one-choice ones
          out[f.key] = chosen.length === 0 ? null : f.multi ? chosen : chosen[0];
        }
    }
  }
  return out;
}

// Removes float noise from division and sums (2.1 + 0.2 = 2.3000000000000003), keeps real precision
const round = (n: number) => Math.round(n * 1e6) / 1e6;

/** Trades oldest first (the order an analyst reads them in); ties by when they were recorded */
const chronological = (trades: Trade[]) => [...trades].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt) || a.seq - b.seq);

export type ExportInput = {
  trades: Trade[];
  workspace: Pick<TradeWorkspace, "name" | "description" | "kind">;
  categories: TradeCategory[];
  options: TradeOption[];
  /** Field keys to include (required ones are always added) */
  fields: string[];
  format: ExportFormat;
  /** ISO timestamp of the export */
  now: string;
};

export function buildExport({ trades, workspace, categories, options, fields: chosen, format, now }: ExportInput): string {
  const all = exportFields(categories);
  const want = new Set(chosen);
  const fields = all.filter((f) => f.required || want.has(f.key));
  const optionById = new Map(options.map((o) => [o.id, o]));
  let cumulative = 0;
  const rows = chronological(trades).map((t) => {
    cumulative += t.resultR;
    return values(t, fields, { workspace: workspace.name, options: optionById, cumulative });
  });
  if (format === "json") return toJson(rows, fields, workspace, now);
  return toCsv(rows, fields);
}

/* ---------------------------------- CSV ---------------------------------- */

const SEP = "; "; // between several choices of one property

function csvCell(v: Value): string {
  if (v == null) return "";
  const s = Array.isArray(v) ? v.join(SEP) : typeof v === "boolean" ? (v ? "true" : "false") : String(v);
  // Quote when needed. Text starting with = or @ would run as a spreadsheet formula, so it gets a
  // leading ' (the only change ever made to a value). Notes starting with - or + (bullet points)
  // are kept exactly as written, so what an AI reads is what you wrote.
  const formula = typeof v === "string" && /^[=@]/.test(s);
  const safe = formula ? `'${s}` : s;
  return /[",\r\n]/.test(safe) || /^\s|\s$/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function toCsv(rows: Record<string, Value>[], fields: ExportField[]): string {
  const lines = [fields.map((f) => csvCell(f.key)).join(","), ...rows.map((r) => fields.map((f) => csvCell(r[f.key] ?? null)).join(","))];
  // Byte-order mark: Excel then reads the file as UTF-8 (accents, emoji in notes)
  return "﻿" + lines.join("\r\n") + "\r\n";
}

/* ---------------------------------- JSON --------------------------------- */

function toJson(rows: Record<string, Value>[], fields: ExportField[], workspace: ExportInput["workspace"], now: string): string {
  const dates = rows.map((r) => r.date as string).filter(Boolean);
  const doc = {
    export: {
      generated_at: now,
      format: "json",
      source: "Life Tracker trading journal",
      workspace: { name: workspace.name, description: workspace.description || null, strategy_type: workspace.kind || null },
      trade_count: rows.length,
      date_range: dates.length ? { from: dates[0], to: dates[dates.length - 1] } : null,
      order: "Trades are in chronological order (trade date, then time recorded).",
      conventions: {
        r_multiple: "Results are in R: multiples of the amount risked on each trade. Positive = profit, negative = loss.",
        missing_values: "null means the value was not recorded for that trade.",
        not_recorded_by_this_journal: "Instrument prices, execution times, position size, fees and money P&L are not part of this journal, so they are not included.",
      },
      fields: Object.fromEntries(fields.map((f) => [f.key, f.description])),
    },
    trades: rows,
  };
  return JSON.stringify(doc, null, 2) + "\n";
}
