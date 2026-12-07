import type { Outcome, Trade, TradeConfig, TradeInput } from "@/types/trading";

/*
 * CSV export and import for one workspace.
 *
 * Columns: the fixed ones below, then one column per trade property (named like the property,
 * several choices separated by "; "). Export writes exactly what import reads, so a file can go
 * from one workspace to another. Imported trades are always added as new trades (they get the
 * next numbers); nothing existing is changed.
 */

const FIXED = ["trade_number", "date", "outcome", "side", "result_r", "expected_r", "stop_loss", "followed_plan", "chart_1m", "chart_15m", "chart_4h", "notes"] as const;
type Fixed = (typeof FIXED)[number];

/** Other spellings people use in their own sheets */
const ALIASES: Record<string, Fixed> = {
  "#": "trade_number",
  trade: "trade_number",
  "trade #": "trade_number",
  number: "trade_number",
  "w/l": "outcome",
  result: "result_r",
  "result (r)": "result_r",
  r: "result_r",
  "l/s": "side",
  "expected rr": "expected_r",
  "exp rr": "expected_r",
  rr: "expected_r",
  sl: "stop_loss",
  "stop loss": "stop_loss",
  "followed plan": "followed_plan",
  "1m": "chart_1m",
  "15m": "chart_15m",
  "4h": "chart_4h",
};

const SEP = "; ";
const MAX_ROWS = 5000;

const quote = (v: string) => (/[",\n\r]/.test(v) || /^\s|\s$/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function tradesToCsv(trades: Trade[], config: TradeConfig): string {
  const used = new Set(trades.flatMap((t) => t.optionIds));
  const optionById = new Map(config.options.map((o) => [o.id, o]));
  // Archived categories only if some trade still has one of their options
  const cats = config.categories.filter((c) => !c.archived || config.options.some((o) => o.categoryId === c.id && used.has(o.id)));
  const header = [...FIXED, ...cats.map((c) => c.name)];
  const rows = trades.map((t) => {
    const byCat = (catId: string) =>
      t.optionIds
        .map((id) => optionById.get(id))
        .filter((o) => o?.categoryId === catId)
        .map((o) => o!.value)
        .join(SEP);
    const fixed: Record<Fixed, string> = {
      trade_number: String(t.seq),
      date: t.date,
      outcome: t.outcome,
      side: t.side ?? "",
      result_r: String(t.resultR),
      expected_r: t.expectedR == null ? "" : String(t.expectedR),
      stop_loss: t.stopLoss == null ? "" : String(t.stopLoss),
      followed_plan: t.followedPlan == null ? "" : t.followedPlan ? "yes" : "no",
      chart_1m: t.chart1m ?? "",
      chart_15m: t.chart15m ?? "",
      chart_4h: t.chart4h ?? "",
      notes: t.notes,
    };
    return [...FIXED.map((f) => fixed[f]), ...cats.map((c) => byCat(c.id))];
  });
  return [header, ...rows].map((r) => r.map(quote).join(",")).join("\r\n") + "\r\n";
}

/** RFC 4180: quoted fields may hold commas, quotes ("") and line breaks. Also reads ; or tab separated files. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.slice(0, src.search(/\r?\n|$/));
  const delim = [",", ";", "\t"].reduce((best, d) => (firstLine.split(d).length > firstLine.split(best).length ? d : best), ",");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const endField = () => {
    row.push(field);
    field = "";
  };
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch !== '"') field += ch;
      else if (src[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = false;
    } else if (ch === '"' && field === "") quoted = true;
    else if (ch === delim) endField();
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      endField();
      rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field !== "" || row.length) {
    endField();
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

export type ImportRow = { line: number; trade: Omit<TradeInput, "optionIds">; choices: { categoryId: string; values: string[] }[] };
export type ImportPlan = { rows: ImportRow[]; errors: string[]; newOptions: { categoryId: string; value: string }[] };

const OUTCOME_WORDS: Record<string, Outcome> = { w: "win", win: "win", won: "win", l: "loss", loss: "loss", lost: "loss", be: "be", "b/e": "be", breakeven: "be", "break-even": "be", "break even": "be" };
const YES = ["yes", "y", "true", "1", "✓", "x"];
const NO = ["no", "n", "false", "0"];

/**
 * Check a file against a workspace before anything is saved: column names, required values,
 * types and dates. Returns the trades to add, or the problems found (nothing is imported then).
 * Property values that don't exist yet are listed as new options (created on import).
 */
export function planImport(text: string, config: TradeConfig): ImportPlan {
  const errors: string[] = [];
  const table = parseCsv(text);
  if (table.length < 2) return { rows: [], errors: ["The file has no trades (a header row and at least one trade are needed)."], newOptions: [] };
  if (table.length - 1 > MAX_ROWS) return { rows: [], errors: [`That's ${table.length - 1} rows. Import at most ${MAX_ROWS} at a time.`], newOptions: [] };

  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
  const catByName = new Map(config.categories.map((c) => [norm(c.name), c]));
  const header = table[0].map(norm);
  const columns = header.map((h) => {
    const fixed = (FIXED as readonly string[]).includes(h.replace(/ /g, "_")) ? (h.replace(/ /g, "_") as Fixed) : ALIASES[h];
    if (fixed) return { fixed } as const;
    const cat = catByName.get(h);
    if (cat) return { cat } as const;
    return { unknown: table[0][header.indexOf(h)].trim() } as const;
  });
  const unknown = columns.flatMap((c) => ("unknown" in c && c.unknown ? [c.unknown] : []));
  if (unknown.length) errors.push(`Unknown column${unknown.length > 1 ? "s" : ""}: ${unknown.map((u) => `"${u}"`).join(", ")}. Use the trade property names of this workspace, or add those properties first.`);
  for (const req of ["date", "outcome", "result_r"] as const) if (!columns.some((c) => "fixed" in c && c.fixed === req)) errors.push(`Missing the "${req}" column.`);
  const seen = new Set<string>();
  for (const c of columns) {
    const key: string = ("fixed" in c ? c.fixed : "cat" in c && c.cat ? c.cat.id : "") ?? "";
    if (key && seen.has(key)) errors.push(`The column "${"fixed" in c ? c.fixed : "cat" in c ? c.cat?.name : key}" appears twice.`);
    seen.add(key);
  }
  if (errors.length) return { rows: [], errors, newOptions: [] };

  const existing = new Map(config.options.map((o) => [`${o.categoryId}|${norm(o.value)}`, o]));
  const newOptions = new Map<string, { categoryId: string; value: string }>();
  const rows: ImportRow[] = [];
  const num = (v: string) => (v.trim() === "" ? null : Number(v.trim().replace(",", ".").replace(/r+$/i, "")));

  table.slice(1).forEach((cells, i) => {
    const line = i + 2;
    const at = (f: Fixed) => {
      const idx = columns.findIndex((c) => "fixed" in c && c.fixed === f);
      return idx < 0 ? "" : (cells[idx] ?? "").trim();
    };
    const bad = (msg: string) => errors.length < 15 && errors.push(`Row ${line}: ${msg}`);

    const date = at("date");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return void bad(`"${date || "(empty)"}" isn't a date. Use YYYY-MM-DD.`);
    const outcome = OUTCOME_WORDS[at("outcome").toLowerCase()];
    if (!outcome) return void bad(`outcome "${at("outcome") || "(empty)"}" should be win, loss or be.`);
    const resultR = num(at("result_r"));
    if (resultR === null || !Number.isFinite(resultR)) return void bad(`result_r "${at("result_r") || "(empty)"}" isn't a number.`);
    if (outcome === "win" && resultR <= 0) return void bad("a win needs a positive result.");
    if (outcome === "loss" && resultR >= 0) return void bad("a loss needs a negative result.");
    const expectedR = num(at("expected_r"));
    const stopLoss = num(at("stop_loss"));
    if (expectedR !== null && !Number.isFinite(expectedR)) return void bad(`expected_r "${at("expected_r")}" isn't a number.`);
    if (stopLoss !== null && !Number.isFinite(stopLoss)) return void bad(`stop_loss "${at("stop_loss")}" isn't a number.`);
    const sideText = at("side").toLowerCase();
    const side = sideText === "" ? null : ["long", "l", "buy"].includes(sideText) ? "long" : ["short", "s", "sell"].includes(sideText) ? "short" : undefined;
    if (side === undefined) return void bad(`side "${at("side")}" should be long or short.`);
    const planText = at("followed_plan").toLowerCase();
    const followedPlan = planText === "" ? null : YES.includes(planText) ? true : NO.includes(planText) ? false : undefined;
    if (followedPlan === undefined) return void bad(`followed_plan "${at("followed_plan")}" should be yes or no.`);

    const choices: ImportRow["choices"] = [];
    let rowOk = true;
    columns.forEach((c, idx) => {
      if (!("cat" in c) || !c.cat) return;
      const raw = (cells[idx] ?? "").trim();
      if (!raw) return;
      const values = [...new Set(raw.split(/\s*;\s*/).map((v) => v.trim().slice(0, 60)).filter(Boolean))];
      if (!c.cat.multi && values.length > 1) {
        rowOk = false;
        return void bad(`${c.cat.name} takes one choice, but has "${raw}".`);
      }
      if (c.cat.outcomeOnly && c.cat.outcomeOnly !== outcome) return; // e.g. a loss reason on a win: ignored, as in the form
      for (const v of values) if (!existing.has(`${c.cat.id}|${norm(v)}`)) newOptions.set(`${c.cat.id}|${norm(v)}`, { categoryId: c.cat.id, value: v });
      choices.push({ categoryId: c.cat.id, values });
    });
    if (!rowOk) return;

    rows.push({
      line,
      trade: { date, outcome, side, resultR, expectedR, stopLoss, followedPlan, chart1m: at("chart_1m") || null, chart15m: at("chart_15m") || null, chart4h: at("chart_4h") || null, notes: at("notes") },
      choices,
    });
  });

  return { rows: errors.length ? [] : rows, errors, newOptions: [...newOptions.values()] };
}

/** File name for an export: "main-strategy-trades-2026-12-07.csv" */
export const csvName = (workspace: string, today: string) => `${workspace.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "trades"}-trades-${today}.csv`;
