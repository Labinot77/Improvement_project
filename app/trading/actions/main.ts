"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { OPTION_COLOR_KEYS, WORKSPACE_COOKIE } from "@/constants/trading";
import * as store from "@/app/trading/store/main";
import { csvName, planImport, tradesToCsv } from "@/app/trading/data/csv";
import { buildExport, exportFileName, type ExportFormat } from "@/app/trading/data/export";
import { today as todayISO } from "@/lib/mics/date";
import type { FormSection, Outcome, TradeConfig, TradeInput } from "@/types/trading";

type Result = { error?: string; id?: string; count?: number; usage?: Record<string, number>; savedAt?: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const SECTIONS: FormSection[] = ["info", "exec", "analysis"];
const OUTCOMES: Outcome[] = ["win", "loss", "be"];

// Trades show on the Trading page and in the calendar (active workspace)
const refresh = () => {
  revalidatePath("/trading");
  revalidatePath("/calendar");
};
const message = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback);

/** Run a store call; turn a thrown error into { error } */
async function run<T>(fn: () => Promise<T>, fallback: string, then?: (v: T) => Result): Promise<Result> {
  try {
    const v = await fn();
    // Server time just after the change: copies of the properties read before it are out of date
    const savedAt = Date.now();
    refresh();
    return { ...(then ? then(v) : {}), savedAt };
  } catch (err) {
    return { error: message(err, fallback) };
  }
}

const text = (v: unknown, max: number) => {
  const s = typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "";
  return s || null;
};
const decimal = (v: unknown) => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
};
function url(v: unknown, label: string): string | null {
  const s = text(v, 500);
  if (!s) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    if (!/^https?:$/.test(u.protocol)) throw new Error();
    return u.toString();
  } catch {
    throw new Error(`${label} isn't a valid link.`);
  }
}

/** Validate and normalise a trade from the form. Throws a readable message. */
function clean(t: TradeInput): TradeInput {
  if (!DATE.test(t.date ?? "") || Number.isNaN(Date.parse(t.date))) throw new Error("Pick the trade date.");
  if (!OUTCOMES.includes(t.outcome)) throw new Error("Choose W, L or BE.");
  const resultR = decimal(t.resultR);
  if (resultR === null || Number.isNaN(resultR)) throw new Error("Enter the result in R (e.g. 2.5 or -1).");
  if (resultR < -100 || resultR > 1000) throw new Error("The result looks out of range.");
  if (t.outcome === "win" && resultR <= 0) throw new Error("A win needs a positive result.");
  if (t.outcome === "loss" && resultR >= 0) throw new Error("A loss needs a negative result.");
  const expectedR = decimal(t.expectedR);
  if (Number.isNaN(expectedR) || (expectedR !== null && (expectedR < 0 || expectedR > 1000))) throw new Error("Expected RR must be 0 or more.");
  const stopLoss = decimal(t.stopLoss);
  if (Number.isNaN(stopLoss) || (stopLoss !== null && stopLoss < 0)) throw new Error("Stop loss must be 0 or more.");
  const optionIds = [...new Set(Array.isArray(t.optionIds) ? t.optionIds : [])];
  if (optionIds.length > 100 || !optionIds.every((id) => typeof id === "string" && UUID.test(id))) throw new Error("Some choices couldn't be read. Reopen the form.");
  return {
    date: t.date,
    outcome: t.outcome,
    side: t.side === "long" || t.side === "short" ? t.side : null,
    stopLoss,
    resultR,
    expectedR,
    optionIds,
    followedPlan: typeof t.followedPlan === "boolean" ? t.followedPlan : null,
    chart1m: url(t.chart1m, "The 1M chart"),
    chart15m: url(t.chart15m, "The 15M chart"),
    chart4h: url(t.chart4h, "The 4H chart"),
    notes: (typeof t.notes === "string" ? t.notes : "").trim().slice(0, 10000),
  };
}

/** Create (id null, into the given workspace) or edit a trade (it stays in its own workspace) */
export async function saveTrade(id: string | null, input: TradeInput, workspaceId: string): Promise<Result> {
  if (id !== null && !UUID.test(id)) return { error: "That trade can't be edited." };
  if (!UUID.test(workspaceId)) return { error: "Choose a workspace first." };
  let trade: TradeInput;
  try {
    trade = clean(input);
  } catch (err) {
    return { error: message(err, "Check the form.") };
  }
  return run(() => store.saveTrade(id, trade, workspaceId), "Couldn't save.", (newId) => ({ id: newId }));
}

export async function removeTrade(id: string): Promise<Result> {
  if (!UUID.test(id)) return { error: "That trade can't be deleted." };
  return run(() => store.deleteTrade(id), "Couldn't delete.");
}

/* -------------------------------- Bulk actions -------------------------------- */

/** Most trades one bulk action takes at once (a workspace holds far fewer) */
const BULK_MAX = 5000;

/** The ids sent from the page: real trade ids, no repeats, within the limit; otherwise null */
function cleanIds(ids: unknown): string[] | null {
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > BULK_MAX) return null;
  if (!ids.every((id) => typeof id === "string" && UUID.test(id))) return null;
  return [...new Set(ids as string[])];
}

export type ExportResult = { error?: string; filename?: string; content?: string; count?: number; missing?: number };

/**
 * The selected trades as a CSV or JSON file, built from the database records (not from what the
 * page shows). Only your trades in this workspace are read; ids that aren't (or no longer exist)
 * are left out and counted in `missing`. Nothing is changed.
 */
export async function exportTrades(workspaceId: string, ids: string[], options: { format: ExportFormat; fields: string[]; day: string }): Promise<ExportResult> {
  if (!UUID.test(workspaceId)) return { error: "Unknown workspace." };
  const list = cleanIds(ids);
  if (!list) return { error: `Select between 1 and ${BULK_MAX} trades.` };
  const format: ExportFormat = options?.format === "json" ? "json" : "csv";
  const fields = Array.isArray(options?.fields) ? options.fields.filter((f): f is string => typeof f === "string" && /^[a-z0-9_]{1,80}$/.test(f)).slice(0, 300) : [];
  const day = typeof options?.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(options.day) ? options.day : todayISO();
  try {
    const workspace = await store.getWorkspace(workspaceId);
    const [trades, config] = await Promise.all([store.getTradesByIds(workspaceId, list), store.getConfig(workspace)]);
    if (!trades.length) return { error: "None of the selected trades exist any more." };
    const content = buildExport({ trades, workspace, categories: config.categories, options: config.options, fields, format, now: new Date().toISOString() });
    return { filename: exportFileName(workspace, format, day), content, count: trades.length, missing: list.length - trades.length };
  } catch (err) {
    return { error: message(err, "Couldn't create the export.") };
  }
}

export type BulkDeleteResult = { error?: string; deleted?: string[]; notFound?: number; failed?: { count: number; reason: string }[] };

/**
 * Delete the selected trades: only yours, only in this workspace. Batches that fail are reported
 * (with their reason) while the rest still go through; ids that weren't found are counted, not
 * treated as errors. Stats, charts and the calendar refresh afterwards.
 */
export async function deleteTrades(workspaceId: string, ids: string[]): Promise<BulkDeleteResult> {
  if (!UUID.test(workspaceId)) return { error: "Unknown workspace." };
  const list = cleanIds(ids);
  if (!list) return { error: `Select between 1 and ${BULK_MAX} trades.` };
  try {
    await store.getWorkspace(workspaceId); // must be yours
    const r = await store.deleteTrades(workspaceId, list);
    if (r.deleted.length) refresh();
    return { deleted: r.deleted, notFound: r.notFound.length, failed: r.failed.map((f) => ({ count: f.ids.length, reason: f.reason })) };
  } catch (err) {
    return { error: message(err, "Couldn't delete the trades.") };
  }
}

export async function renumberTrades(workspaceId: string): Promise<Result> {
  if (!UUID.test(workspaceId)) return { error: "Unknown workspace." };
  return run(() => store.renumberTrades(workspaceId), "Couldn't renumber.", (count) => ({ count }));
}

/* --------------------------------- Categories --------------------------------- */

type CategoryPatch = { name?: string; multi?: boolean; section?: FormSection; outcomeOnly?: Outcome | null; archived?: boolean };

function cleanCategory(p: CategoryPatch): CategoryPatch {
  const out: CategoryPatch = {};
  if (p.name !== undefined) {
    const name = text(p.name, 40);
    if (!name) throw new Error("Give the category a name.");
    out.name = name;
  }
  if (p.multi !== undefined) out.multi = !!p.multi;
  if (p.section !== undefined) {
    if (!SECTIONS.includes(p.section)) throw new Error("Unknown form section.");
    out.section = p.section;
  }
  if (p.outcomeOnly !== undefined) {
    if (p.outcomeOnly !== null && !OUTCOMES.includes(p.outcomeOnly)) throw new Error("Unknown outcome.");
    out.outcomeOnly = p.outcomeOnly;
  }
  if (p.archived !== undefined) out.archived = !!p.archived;
  return out;
}

export async function addCategory(workspaceId: string, input: { name: string; multi: boolean; section: FormSection; outcomeOnly: Outcome | null }): Promise<Result> {
  if (!UUID.test(workspaceId)) return { error: "Unknown workspace." };
  let c: CategoryPatch;
  try {
    c = cleanCategory({ ...input, name: input.name ?? "" });
  } catch (err) {
    return { error: message(err, "Check the category.") };
  }
  return run(
    () => store.insertCategory(workspaceId, { name: c.name!, multi: c.multi ?? false, section: c.section ?? "analysis", outcomeOnly: c.outcomeOnly ?? null }),
    "Couldn't add the category.",
    (id) => ({ id }),
  );
}

export async function editCategory(id: string, patch: CategoryPatch): Promise<Result> {
  if (!UUID.test(id)) return { error: "That category can't be edited." };
  let p: CategoryPatch;
  try {
    p = cleanCategory(patch);
  } catch (err) {
    return { error: message(err, "Check the category.") };
  }
  return run(() => store.updateCategory(id, p), "Couldn't save the category.");
}

export async function removeCategory(id: string): Promise<Result> {
  if (!UUID.test(id)) return { error: "That category can't be deleted." };
  return run(() => store.deleteCategory(id), "Couldn't delete the category.");
}

export async function moveCategories(ids: string[]): Promise<Result> {
  if (!Array.isArray(ids) || !ids.every((id) => UUID.test(id))) return { error: "Couldn't reorder." };
  return run(() => store.reorderCategories(ids.slice(0, 100)), "Couldn't reorder.");
}

/* ---------------------------------- Options ---------------------------------- */

const color = (v: unknown) => (typeof v === "string" && OPTION_COLOR_KEYS.includes(v) ? v : null);

export async function addOption(categoryId: string, value: string, optionColor: string | null = null): Promise<Result> {
  const v = text(value, 60);
  if (!UUID.test(categoryId)) return { error: "Unknown category." };
  if (!v) return { error: "Type a name." };
  return run(() => store.insertOption(categoryId, v, color(optionColor)), "Couldn't add.", (id) => ({ id }));
}

export async function editOption(id: string, patch: { value?: string; color?: string | null; archived?: boolean }): Promise<Result> {
  if (!UUID.test(id)) return { error: "That option can't be edited." };
  const p: { value?: string; color?: string | null; archived?: boolean } = {};
  if (patch.value !== undefined) {
    const v = text(patch.value, 60);
    if (!v) return { error: "Type a name." };
    p.value = v;
  }
  if (patch.color !== undefined) p.color = color(patch.color);
  if (patch.archived !== undefined) p.archived = !!patch.archived;
  return run(() => store.updateOption(id, p), "Couldn't save the option.");
}

export async function removeOption(id: string): Promise<Result> {
  if (!UUID.test(id)) return { error: "That option can't be deleted." };
  return run(() => store.deleteOption(id), "Couldn't delete.");
}

export async function moveOptions(ids: string[]): Promise<Result> {
  if (!Array.isArray(ids) || !ids.every((id) => UUID.test(id))) return { error: "Couldn't reorder." };
  return run(() => store.reorderOptions(ids.slice(0, 200)), "Couldn't reorder.");
}

/** How many trades use each option (for the manager: delete vs archive) */
export async function optionUsage(): Promise<Result> {
  try {
    return { usage: await store.getOptionUsage() };
  } catch (err) {
    return { error: message(err, "Couldn't load usage.") };
  }
}

/** The active workspace's categories and options, for forms opened outside the trading page (e.g. the Create button) */
export async function loadTradeConfig(): Promise<Result & { config?: TradeConfig }> {
  try {
    const { active } = await store.getActiveWorkspace();
    return { config: await store.getConfig(active) };
  } catch (err) {
    return { error: message(err, "Couldn't load your trade properties.") };
  }
}

/* -------------------------------- Workspaces -------------------------------- */

type WorkspaceInput = { name?: string; description?: string | null; kind?: string | null };

function cleanWorkspace(w: WorkspaceInput) {
  const out: { name?: string; description?: string | null; kind?: string | null } = {};
  if (w.name !== undefined) {
    const name = text(w.name, 60);
    if (!name) throw new Error("Give the workspace a name.");
    out.name = name;
  }
  if (w.description !== undefined) out.description = typeof w.description === "string" ? w.description.trim().slice(0, 300) || null : null;
  if (w.kind !== undefined) out.kind = text(w.kind, 40);
  return out;
}

/** Remember which workspace the journal shows (only an id; every read checks it's the user's) */
async function remember(id: string) {
  (await cookies()).set(WORKSPACE_COOKIE, id, { path: "/", maxAge: 60 * 60 * 24 * 400, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
}

/** Show another workspace. The page reloads its data for it; nothing from the previous one stays. */
export async function switchWorkspace(id: string): Promise<Result> {
  if (!UUID.test(id)) return { error: "Unknown workspace." };
  try {
    const w = await store.getWorkspace(id);
    if (w.archived) return { error: "Restore that workspace first." };
    await remember(id);
    refresh();
    return { id };
  } catch (err) {
    return { error: message(err, "Couldn't switch.") };
  }
}

/** Create a workspace (empty; optionally with a copy of another workspace's trade properties) and switch to it */
export async function addWorkspace(input: WorkspaceInput & { copyFrom?: string | null }): Promise<Result> {
  let w: ReturnType<typeof cleanWorkspace>;
  try {
    w = cleanWorkspace({ name: input.name ?? "", description: input.description ?? null, kind: input.kind ?? null });
  } catch (err) {
    return { error: message(err, "Check the workspace.") };
  }
  const copyFrom = input.copyFrom && UUID.test(input.copyFrom) ? input.copyFrom : null;
  return run(
    async () => {
      const id = await store.createWorkspace({ name: w.name!, description: w.description ?? null, kind: w.kind ?? null, copyFrom });
      await remember(id);
      return id;
    },
    "Couldn't create the workspace.",
    (id) => ({ id }),
  );
}

export async function editWorkspace(id: string, patch: WorkspaceInput & { archived?: boolean }): Promise<Result> {
  if (!UUID.test(id)) return { error: "Unknown workspace." };
  let p: ReturnType<typeof cleanWorkspace> & { archived?: boolean };
  try {
    p = cleanWorkspace(patch);
    if (patch.archived !== undefined) p.archived = !!patch.archived;
  } catch (err) {
    return { error: message(err, "Check the workspace.") };
  }
  return run(() => store.updateWorkspace(id, p), "Couldn't save the workspace.");
}

/** Delete a workspace and everything in it. The typed name must match, so it can't happen by accident. */
export async function removeWorkspace(id: string, typedName: string): Promise<Result> {
  if (!UUID.test(id)) return { error: "Unknown workspace." };
  try {
    const w = await store.getWorkspace(id);
    if ((typedName ?? "").trim().toLowerCase() !== w.name.trim().toLowerCase()) return { error: "Type the workspace's name to confirm." };
  } catch (err) {
    return { error: message(err, "Couldn't delete the workspace.") };
  }
  return run(() => store.deleteWorkspace(id), "Couldn't delete the workspace.");
}

export async function moveWorkspaces(ids: string[]): Promise<Result> {
  if (!Array.isArray(ids) || !ids.every((id) => UUID.test(id))) return { error: "Couldn't reorder." };
  return run(() => store.reorderWorkspaces(ids.slice(0, 100)), "Couldn't reorder.");
}

/** Every trade in a workspace as CSV (one column per trade property) */
export async function exportTradesCsv(workspaceId: string): Promise<Result & { csv?: string; filename?: string }> {
  if (!UUID.test(workspaceId)) return { error: "Unknown workspace." };
  try {
    const w = await store.getWorkspace(workspaceId);
    const [trades, config] = await Promise.all([store.getTrades(w.id, null, null), store.getConfig(w)]);
    return { csv: tradesToCsv(trades, config), filename: csvName(w.name, todayISO()), count: trades.length };
  } catch (err) {
    return { error: message(err, "Couldn't export.") };
  }
}

/**
 * Add trades from a CSV file to a workspace. The whole file is checked first; if anything is wrong,
 * nothing is imported and the problems are listed. Imported trades are always new trades: nothing
 * existing is changed. Property values that don't exist yet are added as options.
 */
export async function importTradesCsv(
  workspaceId: string,
  csv: string,
  /** Only check the file: report what would be added, save nothing */
  dryRun = false,
): Promise<Result & { problems?: string[]; added?: number; newOptions?: string[] }> {
  if (!UUID.test(workspaceId)) return { error: "Unknown workspace." };
  if (typeof csv !== "string" || !csv.trim()) return { error: "The file is empty." };
  if (csv.length > 3_000_000) return { error: "The file is too large (3 MB at most)." };
  try {
    const w = await store.getWorkspace(workspaceId);
    let config = await store.getConfig(w);
    const plan = planImport(csv, config);
    if (plan.errors.length) return { problems: plan.errors };
    // Same checks as the form (links, ranges…), on every row before anything is written
    const problems: string[] = [];
    for (const row of plan.rows) {
      try {
        clean({ ...row.trade, optionIds: [] });
      } catch (err) {
        if (problems.length < 15) problems.push(`Row ${row.line}: ${message(err, "invalid")}`);
      }
    }
    if (problems.length) return { problems };
    const newNames = plan.newOptions.map((o) => `${config.categories.find((c) => c.id === o.categoryId)?.name}: ${o.value}`);
    if (dryRun) return { added: plan.rows.length, newOptions: newNames };

    // Missing options first (an archived one with the same name comes back)
    for (const o of plan.newOptions) await store.insertOption(o.categoryId, o.value, null);
    if (plan.newOptions.length) config = await store.getConfig(w);
    const idOf = new Map(config.options.map((o) => [`${o.categoryId}|${o.value.trim().toLowerCase()}`, o.id]));

    let added = 0;
    for (const row of plan.rows) {
      const optionIds = row.choices.flatMap((c) => c.values.map((v) => idOf.get(`${c.categoryId}|${v.trim().toLowerCase()}`)).filter((id): id is string => !!id));
      await store.saveTrade(null, clean({ ...row.trade, optionIds }), w.id).catch((err) => {
        throw new Error(`Row ${row.line}: ${message(err, "couldn't be saved")}. ${added} trade${added === 1 ? " was" : "s were"} added before it.`);
      });
      added++;
    }
    refresh();
    return { added, newOptions: newNames };
  } catch (err) {
    refresh();
    return { error: message(err, "Couldn't import.") };
  }
}
