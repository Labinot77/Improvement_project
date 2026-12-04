import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/user/getUser_server";
import { DEFAULT_CATEGORIES } from "@/constants/trading";
import type { CategoryKey, FormSection, Outcome, Trade, TradeCategory, TradeConfig, TradeInput, TradeLite, TradeOption } from "@/types/trading";

// Tables: trades (one row per trade), trade_categories + trade_options (the user's own dropdowns)
// and trade_selections (which options each trade has). See supabase/trade_config.sql.
// Statistics are never stored: they're calculated from the rows (app/trading/data/stats.ts).

const COLUMNS = "id, seq, date, outcome, side, stop_loss, result_r, expected_r, followed_plan, chart_1m, chart_15m, chart_4h, notes, created_at, trade_selections(option_id)";

type Row = {
  id: string;
  seq: number;
  date: string;
  outcome: Trade["outcome"];
  side: Trade["side"];
  stop_loss: number | string | null;
  result_r: number | string;
  expected_r: number | string | null;
  followed_plan: boolean | null;
  chart_1m: string | null;
  chart_15m: string | null;
  chart_4h: string | null;
  notes: string | null;
  created_at: string;
  trade_selections: { option_id: string }[] | null;
};

const num = (v: number | string | null) => (v == null ? null : Number(v));

function toTrade(r: Row): Trade {
  return {
    id: r.id,
    seq: r.seq,
    date: r.date,
    outcome: r.outcome,
    side: r.side,
    stopLoss: num(r.stop_loss),
    resultR: Number(r.result_r),
    expectedR: num(r.expected_r),
    optionIds: (r.trade_selections ?? []).map((s) => s.option_id),
    followedPlan: r.followed_plan,
    chart1m: r.chart_1m,
    chart15m: r.chart_15m,
    chart4h: r.chart_4h,
    notes: r.notes ?? "",
    createdAt: r.created_at,
  };
}

async function client() {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  return { user, supabase: await createClient() };
}

/** Postgres error → short readable message */
function fail(error: { code?: string; message: string }, messages: Record<string, string> = {}): never {
  throw new Error(messages[error.code ?? ""] ?? error.message);
}

const PAGE = 1000; // Supabase returns at most 1000 rows per request: read in pages

/** Trades in a date range (inclusive; null = no bound), oldest first, with their options */
export async function getTrades(from: string | null, to: string | null): Promise<Trade[]> {
  const { user, supabase } = await client();
  const out: Trade[] = [];
  for (let page = 0; page < 50; page++) {
    let q = supabase.from("trades").select(COLUMNS).eq("user_id", user.id);
    if (from) q = q.gte("date", from);
    if (to) q = q.lte("date", to);
    const { data, error } = await q.order("date").order("created_at").range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) fail(error);
    out.push(...(data as unknown as Row[]).map(toTrade));
    if (!data || data.length < PAGE) break;
  }
  return out;
}

/** Every trade, lightly (number, date, result…): lifetime stats, trade-number spans and month comparison */
export async function getTradeLites(): Promise<TradeLite[]> {
  const { user, supabase } = await client();
  const out: TradeLite[] = [];
  type LiteRow = { seq: number; date: string; outcome: Outcome; result_r: number | string; expected_r: number | string | null; followed_plan: boolean | null; created_at: string };
  for (let page = 0; page < 50; page++) {
    const { data, error } = await supabase
      .from("trades")
      .select("seq, date, outcome, result_r, expected_r, followed_plan, created_at")
      .eq("user_id", user.id)
      .order("date")
      .order("created_at")
      .range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) fail(error);
    out.push(
      ...(data as LiteRow[]).map((r) => ({
        seq: r.seq,
        date: r.date,
        outcome: r.outcome,
        resultR: Number(r.result_r),
        expectedR: num(r.expected_r),
        followedPlan: r.followed_plan,
        createdAt: r.created_at,
      })),
    );
    if (!data || data.length < PAGE) break;
  }
  return out;
}

/** Create (id null) or edit a trade and its options, in one transaction */
export async function saveTrade(id: string | null, t: TradeInput): Promise<string> {
  const { supabase } = await client();
  const { data, error } = await supabase.rpc("save_trade", {
    p_id: id,
    p_trade: {
      date: t.date,
      outcome: t.outcome,
      side: t.side,
      stop_loss: t.stopLoss,
      result_r: t.resultR,
      expected_r: t.expectedR,
      followed_plan: t.followedPlan,
      chart_1m: t.chart1m,
      chart_15m: t.chart15m,
      chart_4h: t.chart4h,
      notes: t.notes,
    },
    p_options: t.optionIds,
  });
  if (error) fail(error, { "23514": "Check the result: a win needs a positive R and a loss a negative one." });
  return data as string;
}

export async function deleteTrade(id: string) {
  const { user, supabase } = await client();
  const { error } = await supabase.from("trades").delete().eq("id", id).eq("user_id", user.id);
  if (error) fail(error);
}

/** Number every trade again in date order (#1 = oldest). Returns how many numbers changed. */
export async function renumberTrades(): Promise<number> {
  const { supabase } = await client();
  const { data, error } = await supabase.rpc("renumber_trades");
  if (error) fail(error);
  return Number(data ?? 0);
}

/* ------------------------------ Configuration ------------------------------ */

type CategoryRow = { id: string; key: CategoryKey | null; name: string; multi: boolean; section: FormSection; outcome_only: Outcome | null; position: number; archived_at: string | null };
type OptionRow = { id: string; category_id: string; value: string; color: string | null; position: number; archived_at: string | null };

const toCategory = (r: CategoryRow): TradeCategory => ({
  id: r.id,
  key: r.key,
  name: r.name,
  multi: r.multi,
  section: r.section,
  outcomeOnly: r.outcome_only,
  position: r.position,
  archived: !!r.archived_at,
});
const toOption = (r: OptionRow): TradeOption => ({ id: r.id, categoryId: r.category_id, value: r.value, color: r.color, position: r.position, archived: !!r.archived_at });

/** The user's categories and options. On the first visit the starting set is created once; after that it's all theirs. */
export async function getConfig(): Promise<TradeConfig> {
  const { user, supabase } = await client();
  const read = () =>
    Promise.all([
      supabase.from("trade_categories").select("id, key, name, multi, section, outcome_only, position, archived_at").eq("user_id", user.id).order("position").order("created_at"),
      supabase.from("trade_options").select("id, category_id, value, color, position, archived_at").eq("user_id", user.id).order("position").order("created_at"),
    ]);
  let [cats, opts] = await read();
  if (cats.error) fail(cats.error);
  if (opts.error) fail(opts.error);

  if (!cats.data.length) {
    const ins = await supabase
      .from("trade_categories")
      .insert(DEFAULT_CATEGORIES.map((c, position) => ({ user_id: user.id, key: c.key, name: c.name, multi: !!c.multi, section: c.section, outcome_only: c.outcomeOnly ?? null, position })))
      .select("id, key");
    // A parallel first visit may have seeded already (unique key): just read again
    if (!ins.error) {
      const idOf = new Map((ins.data as { id: string; key: CategoryKey }[]).map((r) => [r.key, r.id]));
      await supabase
        .from("trade_options")
        .insert(DEFAULT_CATEGORIES.flatMap((c) => c.options.map((value, position) => ({ user_id: user.id, category_id: idOf.get(c.key), value, position }))));
    }
    [cats, opts] = await read();
    if (cats.error) fail(cats.error);
    if (opts.error) fail(opts.error);
  }
  return { categories: (cats.data as CategoryRow[]).map(toCategory), options: (opts.data as OptionRow[]).map(toOption) };
}

/** How many trades use each option (options in no trade are missing) */
export async function getOptionUsage(): Promise<Record<string, number>> {
  const { supabase } = await client();
  const { data, error } = await supabase.rpc("trade_option_usage");
  if (error) fail(error);
  return Object.fromEntries(((data ?? []) as { option_id: string; trades: number | string }[]).map((r) => [r.option_id, Number(r.trades)]));
}

const DUPLICATE_CATEGORY = { "23505": "There's already a category with that name" };
const DUPLICATE_OPTION = { "23505": "That option already exists in this category" };

export async function insertCategory(c: { name: string; multi: boolean; section: FormSection; outcomeOnly: Outcome | null }) {
  const { user, supabase } = await client();
  const { data: last } = await supabase.from("trade_categories").select("position").eq("user_id", user.id).order("position", { ascending: false }).limit(1);
  const position = ((last as { position: number }[] | null)?.[0]?.position ?? -1) + 1;
  const { data, error } = await supabase
    .from("trade_categories")
    .insert({ user_id: user.id, name: c.name, multi: c.multi, section: c.section, outcome_only: c.outcomeOnly, position })
    .select("id")
    .single();
  if (error) fail(error, DUPLICATE_CATEGORY);
  return (data as { id: string }).id;
}

export async function updateCategory(id: string, patch: Partial<{ name: string; multi: boolean; section: FormSection; outcomeOnly: Outcome | null; archived: boolean }>) {
  const { user, supabase } = await client();
  const row: Record<string, unknown> = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.multi !== undefined) row.multi = patch.multi;
  if (patch.section !== undefined) row.section = patch.section;
  if (patch.outcomeOnly !== undefined) row.outcome_only = patch.outcomeOnly;
  if (patch.archived !== undefined) row.archived_at = patch.archived ? new Date().toISOString() : null;
  const { data, error } = await supabase.from("trade_categories").update(row).eq("id", id).eq("user_id", user.id).select("id");
  if (error) fail(error, DUPLICATE_CATEGORY);
  if (!data?.length) throw new Error("That category no longer exists");
}

/** Delete a category and its options. The database refuses if any trade uses one of them. */
export async function deleteCategory(id: string) {
  const { user, supabase } = await client();
  const { error } = await supabase.from("trade_categories").delete().eq("id", id).eq("user_id", user.id);
  if (error) fail(error, { "23503": "Trades use this category, so it can only be archived" });
}

export async function reorderCategories(ids: string[]) {
  const { user, supabase } = await client();
  const res = await Promise.all(ids.map((id, position) => supabase.from("trade_categories").update({ position }).eq("id", id).eq("user_id", user.id)));
  const err = res.find((r) => r.error)?.error;
  if (err) fail(err);
}

/** Add an option. If an archived one has the same name, it's brought back instead. Returns its id. */
export async function insertOption(categoryId: string, value: string, color: string | null) {
  const { user, supabase } = await client();
  const { data: existing } = await supabase.from("trade_options").select("id, value, archived_at").eq("user_id", user.id).eq("category_id", categoryId).ilike("value", value.replace(/[\\%_]/g, "\\$&"));
  const match = (existing as { id: string; archived_at: string | null }[] | null)?.[0];
  if (match) {
    if (!match.archived_at) throw new Error(DUPLICATE_OPTION["23505"]);
    const { error } = await supabase.from("trade_options").update({ archived_at: null }).eq("id", match.id).eq("user_id", user.id);
    if (error) fail(error);
    return match.id;
  }
  const { data: last } = await supabase.from("trade_options").select("position").eq("user_id", user.id).eq("category_id", categoryId).order("position", { ascending: false }).limit(1);
  const position = ((last as { position: number }[] | null)?.[0]?.position ?? -1) + 1;
  const { data, error } = await supabase.from("trade_options").insert({ user_id: user.id, category_id: categoryId, value, color, position }).select("id").single();
  if (error) fail(error, { ...DUPLICATE_OPTION, "23503": "That category no longer exists" });
  return (data as { id: string }).id;
}

/** Rename, recolour or archive an option. Trades point at the option, so a rename shows on every trade that uses it. */
export async function updateOption(id: string, patch: Partial<{ value: string; color: string | null; archived: boolean }>) {
  const { user, supabase } = await client();
  const row: Record<string, unknown> = {};
  if (patch.value !== undefined) row.value = patch.value;
  if (patch.color !== undefined) row.color = patch.color;
  if (patch.archived !== undefined) row.archived_at = patch.archived ? new Date().toISOString() : null;
  const { data, error } = await supabase.from("trade_options").update(row).eq("id", id).eq("user_id", user.id).select("id");
  if (error) fail(error, DUPLICATE_OPTION);
  if (!data?.length) throw new Error("That option no longer exists");
}

/** Delete an option outright. The database refuses if any trade uses it (archive it instead). */
export async function deleteOption(id: string) {
  const { user, supabase } = await client();
  const { error } = await supabase.from("trade_options").delete().eq("id", id).eq("user_id", user.id);
  if (error) fail(error, { "23503": "Trades use this option, so it can only be archived" });
}

export async function reorderOptions(ids: string[]) {
  const { user, supabase } = await client();
  const res = await Promise.all(ids.map((id, position) => supabase.from("trade_options").update({ position }).eq("id", id).eq("user_id", user.id)));
  const err = res.find((r) => r.error)?.error;
  if (err) fail(err);
}
