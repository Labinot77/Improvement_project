"use server";

import { revalidatePath } from "next/cache";
import { OPTION_FIELD_KEYS } from "@/constants/trading";
import { deleteOption, deleteTrade, insertOption, insertTrade, renameOption, reorderOptions, updateTrade } from "@/app/trading/store/main";
import type { OptionField, TradeInput } from "@/types/trading";

type Result = { error?: string; id?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const refresh = () => revalidatePath("/trading");

const text = (v: unknown, max: number) => {
  const s = typeof v === "string" ? v.trim().slice(0, max) : "";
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
  if (!["win", "loss", "be"].includes(t.outcome)) throw new Error("Choose W, L or BE.");
  const resultR = decimal(t.resultR);
  if (resultR === null || Number.isNaN(resultR)) throw new Error("Enter the result in R (e.g. 2.5 or -1).");
  if (resultR < -100 || resultR > 1000) throw new Error("The result looks out of range.");
  if (t.outcome === "win" && resultR <= 0) throw new Error("A win needs a positive result.");
  if (t.outcome === "loss" && resultR >= 0) throw new Error("A loss needs a negative result.");
  const expectedR = decimal(t.expectedR);
  if (Number.isNaN(expectedR) || (expectedR !== null && (expectedR < 0 || expectedR > 1000))) throw new Error("Expected RR must be 0 or more.");
  const stopLoss = decimal(t.stopLoss);
  if (Number.isNaN(stopLoss) || (stopLoss !== null && stopLoss < 0)) throw new Error("Stop loss must be 0 or more.");
  const confluences = [...new Set((Array.isArray(t.confluences) ? t.confluences : []).map((c) => text(c, 60)).filter((c): c is string => !!c))].slice(0, 20);
  return {
    date: t.date,
    session: text(t.session, 60),
    dailyBias: text(t.dailyBias, 60),
    outcome: t.outcome,
    entryType: text(t.entryType, 60),
    side: t.side === "long" || t.side === "short" ? t.side : null,
    stopLoss,
    resultR,
    expectedR,
    target: text(t.target, 120),
    setup: text(t.setup, 60),
    confluences,
    lossReason: t.outcome === "loss" ? text(t.lossReason, 120) : null,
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
    return { error: err instanceof Error ? err.message : "Check the form." };
  }
  try {
    if (id) await updateTrade(id, trade);
    const newId = id ? id : await insertTrade(trade);
    refresh();
    return { id: newId };
  } catch (err) {
    return { error: err instanceof Error ? `Couldn't save: ${err.message}` : "Couldn't save." };
  }
}

export async function removeTrade(id: string): Promise<Result> {
  if (!UUID.test(id)) return { error: "That trade can't be deleted." };
  try {
    await deleteTrade(id);
    refresh();
    return {};
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Couldn't delete." };
  }
}

/* ------------------------------ Dropdown options ------------------------------ */

export async function addOption(field: OptionField, value: string): Promise<Result> {
  const v = text(value, 60);
  if (!OPTION_FIELD_KEYS.includes(field)) return { error: "Unknown list." };
  if (!v) return { error: "Type a name." };
  try {
    await insertOption(field, v);
    refresh();
    return {};
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Couldn't add." };
  }
}

export async function editOption(id: string, value: string): Promise<Result> {
  const v = text(value, 60);
  if (!UUID.test(id)) return { error: "That option can't be edited." };
  if (!v) return { error: "Type a name." };
  try {
    await renameOption(id, v);
    refresh();
    return {};
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Couldn't rename." };
  }
}

export async function removeOption(id: string): Promise<Result> {
  if (!UUID.test(id)) return { error: "That option can't be deleted." };
  try {
    await deleteOption(id);
    refresh();
    return {};
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Couldn't delete." };
  }
}

export async function moveOptions(ids: string[]): Promise<Result> {
  if (!ids.every((id) => UUID.test(id))) return { error: "Couldn't reorder." };
  try {
    await reorderOptions(ids.slice(0, 200));
    refresh();
    return {};
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Couldn't reorder." };
  }
}
