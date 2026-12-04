"use server";

import { revalidatePath } from "next/cache";
import { OPTION_COLOR_KEYS } from "@/constants/trading";
import * as store from "@/app/trading/store/main";
import type { FormSection, Outcome, TradeConfig, TradeInput } from "@/types/trading";

type Result = { error?: string; id?: string; count?: number; usage?: Record<string, number> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const SECTIONS: FormSection[] = ["info", "exec", "analysis"];
const OUTCOMES: Outcome[] = ["win", "loss", "be"];

const refresh = () => revalidatePath("/trading");
const message = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback);

/** Run a store call; turn a thrown error into { error } */
async function run<T>(fn: () => Promise<T>, fallback: string, then?: (v: T) => Result): Promise<Result> {
  try {
    const v = await fn();
    refresh();
    return then ? then(v) : {};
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

/** Create (id null) or edit a trade */
export async function saveTrade(id: string | null, input: TradeInput): Promise<Result> {
  if (id !== null && !UUID.test(id)) return { error: "That trade can't be edited." };
  let trade: TradeInput;
  try {
    trade = clean(input);
  } catch (err) {
    return { error: message(err, "Check the form.") };
  }
  return run(() => store.saveTrade(id, trade), "Couldn't save.", (newId) => ({ id: newId }));
}

export async function removeTrade(id: string): Promise<Result> {
  if (!UUID.test(id)) return { error: "That trade can't be deleted." };
  return run(() => store.deleteTrade(id), "Couldn't delete.");
}

export async function renumberTrades(): Promise<Result> {
  return run(() => store.renumberTrades(), "Couldn't renumber.", (count) => ({ count }));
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

export async function addCategory(input: { name: string; multi: boolean; section: FormSection; outcomeOnly: Outcome | null }): Promise<Result> {
  let c: CategoryPatch;
  try {
    c = cleanCategory({ ...input, name: input.name ?? "" });
  } catch (err) {
    return { error: message(err, "Check the category.") };
  }
  return run(
    () => store.insertCategory({ name: c.name!, multi: c.multi ?? false, section: c.section ?? "analysis", outcomeOnly: c.outcomeOnly ?? null }),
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

/** The user's categories and options, for forms opened outside the trading page (e.g. the Create button) */
export async function loadTradeConfig(): Promise<Result & { config?: TradeConfig }> {
  try {
    return { config: await store.getConfig() };
  } catch (err) {
    return { error: message(err, "Couldn't load your trade properties.") };
  }
}
