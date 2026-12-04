import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/user/getUser_server";
import { OPTION_FIELDS, OPTION_FIELD_KEYS } from "@/constants/trading";
import type { OptionField, Trade, TradeInput, TradeLite, TradeOption, TradeOptions } from "@/types/trading";

// Tables: trades (one row per trade) and trade_options (the user's dropdown values).
// Statistics are never stored: they're calculated from the rows (app/trading/data/stats.ts).

const COLUMNS =
  "id, date, session, daily_bias, outcome, entry_type, side, stop_loss, result_r, expected_r, target, setup, confluences, loss_reason, followed_plan, chart_1m, chart_15m, chart_4h, notes, created_at";

type Row = {
  id: string;
  date: string;
  session: string | null;
  daily_bias: string | null;
  outcome: Trade["outcome"];
  entry_type: string | null;
  side: Trade["side"];
  stop_loss: number | string | null;
  result_r: number | string;
  expected_r: number | string | null;
  target: string | null;
  setup: string | null;
  confluences: string[] | null;
  loss_reason: string | null;
  followed_plan: boolean | null;
  chart_1m: string | null;
  chart_15m: string | null;
  chart_4h: string | null;
  notes: string | null;
  created_at: string;
};

const num = (v: number | string | null) => (v == null ? null : Number(v));

function toTrade(r: Row): Trade {
  return {
    id: r.id,
    date: r.date,
    session: r.session,
    dailyBias: r.daily_bias,
    outcome: r.outcome,
    entryType: r.entry_type,
    side: r.side,
    stopLoss: num(r.stop_loss),
    resultR: Number(r.result_r),
    expectedR: num(r.expected_r),
    target: r.target,
    setup: r.setup,
    confluences: r.confluences ?? [],
    lossReason: r.loss_reason,
    followedPlan: r.followed_plan,
    chart1m: r.chart_1m,
    chart15m: r.chart_15m,
    chart4h: r.chart_4h,
    notes: r.notes ?? "",
    createdAt: r.created_at,
  };
}

function toRow(t: TradeInput) {
  return {
    date: t.date,
    session: t.session,
    daily_bias: t.dailyBias,
    outcome: t.outcome,
    entry_type: t.entryType,
    side: t.side,
    stop_loss: t.stopLoss,
    result_r: t.resultR,
    expected_r: t.expectedR,
    target: t.target,
    setup: t.setup,
    confluences: t.confluences,
    loss_reason: t.lossReason,
    followed_plan: t.followedPlan,
    chart_1m: t.chart1m,
    chart_15m: t.chart15m,
    chart_4h: t.chart4h,
    notes: t.notes,
  };
}

async function client() {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  return { user, supabase: await createClient() };
}

const PAGE = 1000; // Supabase returns at most 1000 rows per request: read in pages

/** Trades in a date range (inclusive; null = no bound), oldest first */
export async function getTrades(from: string | null, to: string | null): Promise<Trade[]> {
  const { user, supabase } = await client();
  const out: Trade[] = [];
  for (let page = 0; page < 50; page++) {
    let q = supabase.from("trades").select(COLUMNS).eq("user_id", user.id);
    if (from) q = q.gte("date", from);
    if (to) q = q.lte("date", to);
    const { data, error } = await q.order("date").order("created_at").range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) throw new Error(error.message);
    out.push(...(data as Row[]).map(toTrade));
    if (!data || data.length < PAGE) break;
  }
  return out;
}

/** Date, outcome and result only, for comparing months (much lighter than full trades) */
export async function getTradeLites(from: string, to: string): Promise<TradeLite[]> {
  const { user, supabase } = await client();
  const out: TradeLite[] = [];
  for (let page = 0; page < 50; page++) {
    const { data, error } = await supabase
      .from("trades")
      .select("date, outcome, result_r")
      .eq("user_id", user.id)
      .gte("date", from)
      .lte("date", to)
      .order("date")
      .range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) throw new Error(error.message);
    out.push(...(data as { date: string; outcome: Trade["outcome"]; result_r: number | string }[]).map((r) => ({ date: r.date, outcome: r.outcome, resultR: Number(r.result_r) })));
    if (!data || data.length < PAGE) break;
  }
  return out;
}

/** First trade date (for "All time" and the month picker), or null */
export async function getFirstTradeDate(): Promise<string | null> {
  const { user, supabase } = await client();
  const { data, error } = await supabase.from("trades").select("date").eq("user_id", user.id).order("date").limit(1);
  if (error) throw new Error(error.message);
  return (data as { date: string }[])[0]?.date ?? null;
}

export async function insertTrade(t: TradeInput) {
  const { user, supabase } = await client();
  const { data, error } = await supabase.from("trades").insert({ user_id: user.id, ...toRow(t) }).select("id").single();
  if (error) throw new Error(error.message);
  return (data as { id: string }).id;
}

export async function updateTrade(id: string, t: TradeInput) {
  const { user, supabase } = await client();
  const { data, error } = await supabase
    .from("trades")
    .update({ ...toRow(t), updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error("That trade no longer exists");
}

export async function deleteTrade(id: string) {
  const { user, supabase } = await client();
  const { error } = await supabase.from("trades").delete().eq("id", id).eq("user_id", user.id);
  if (error) throw new Error(error.message);
}

/* --------------------------------- Options --------------------------------- */

/** The user's dropdown options. A field with none yet gets the defaults (once), which they can then edit. */
export async function getOptions(): Promise<TradeOptions> {
  const { user, supabase } = await client();
  const { data, error } = await supabase.from("trade_options").select("id, field, value, position").eq("user_id", user.id).order("position").order("created_at");
  if (error) throw new Error(error.message);
  let rows = (data ?? []) as TradeOption[];
  // First visit: seed every field at once (later, an emptied field stays empty)
  if (!rows.length) {
    const seed = OPTION_FIELD_KEYS.flatMap((field) => OPTION_FIELDS[field].defaults.map((value, position) => ({ user_id: user.id, field, value, position })));
    const ins = await supabase.from("trade_options").insert(seed).select("id, field, value, position");
    if (!ins.error) rows = (ins.data ?? []) as TradeOption[];
  }
  const out = Object.fromEntries(OPTION_FIELD_KEYS.map((f) => [f, [] as TradeOption[]])) as TradeOptions;
  for (const r of rows) out[r.field]?.push(r);
  return out;
}

export async function insertOption(field: OptionField, value: string) {
  const { user, supabase } = await client();
  const { count } = await supabase.from("trade_options").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("field", field);
  const { error } = await supabase.from("trade_options").insert({ user_id: user.id, field, value, position: count ?? 0 });
  if (error) throw new Error(error.code === "23505" ? "That option already exists" : error.message);
}

/** Rename an option and update the trades that use it, so history stays consistent */
export async function renameOption(id: string, value: string) {
  const { user, supabase } = await client();
  const { data: old, error: e1 } = await supabase.from("trade_options").select("field, value").eq("id", id).eq("user_id", user.id).single();
  if (e1 || !old) throw new Error("That option no longer exists");
  const { error } = await supabase.from("trade_options").update({ value }).eq("id", id).eq("user_id", user.id);
  if (error) throw new Error(error.code === "23505" ? "That option already exists" : error.message);
  const o = old as { field: OptionField; value: string };
  if (o.value === value) return;
  const column = { session: "session", daily_bias: "daily_bias", entry_type: "entry_type", target: "target", setup: "setup", loss_reason: "loss_reason" } as const;
  if (o.field === "confluence") {
    const { data: rows } = await supabase.from("trades").select("id, confluences").eq("user_id", user.id).contains("confluences", [o.value]);
    for (const r of (rows ?? []) as { id: string; confluences: string[] }[])
      await supabase.from("trades").update({ confluences: r.confluences.map((c) => (c === o.value ? value : c)) }).eq("id", r.id).eq("user_id", user.id);
  } else {
    await supabase.from("trades").update({ [column[o.field]]: value }).eq("user_id", user.id).eq(column[o.field], o.value);
  }
}

/** Remove an option from the dropdown. Trades keep their value (history isn't rewritten). */
export async function deleteOption(id: string) {
  const { user, supabase } = await client();
  const { error } = await supabase.from("trade_options").delete().eq("id", id).eq("user_id", user.id);
  if (error) throw new Error(error.message);
}

export async function reorderOptions(ids: string[]) {
  const { user, supabase } = await client();
  await Promise.all(ids.map((id, position) => supabase.from("trade_options").update({ position }).eq("id", id).eq("user_id", user.id)));
}
