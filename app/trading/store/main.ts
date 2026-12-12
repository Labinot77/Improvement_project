import "server-only";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/user/getUser_server";
import { DEFAULT_CATEGORIES, DEFAULT_WORKSPACE_NAME, WORKSPACE_COOKIE } from "@/constants/trading";
import type { CategoryKey, FormSection, Outcome, Trade, TradeCategory, TradeConfig, TradeInput, TradeLite, TradeOption, TradeWorkspace } from "@/types/trading";

// Tables: trade_workspaces (independent datasets), trades (one row per trade), trade_categories +
// trade_options (each workspace's own dropdowns) and trade_selections (which options each trade has).
// See supabase/trade_config.sql and supabase/trade_workspaces.sql.
// Every read and write here is scoped to one workspace; the database also refuses to mix them.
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

/* -------------------------------- Workspaces -------------------------------- */

type WorkspaceRow = { id: string; name: string; description: string | null; kind: string | null; position: number; archived_at: string | null; created_at: string };

/** Every workspace (archived too), in the user's order, with its trade count */
export async function listWorkspaces(): Promise<TradeWorkspace[]> {
  const { user, supabase } = await client();
  const [rows, counts] = await Promise.all([
    supabase.from("trade_workspaces").select("id, name, description, kind, position, archived_at, created_at").eq("user_id", user.id).order("position").order("created_at"),
    supabase.rpc("trade_workspace_counts"),
  ]);
  if (rows.error) fail(rows.error);
  if (counts.error) fail(counts.error);
  const count = new Map(((counts.data ?? []) as { workspace_id: string; trades: number | string }[]).map((r) => [r.workspace_id, Number(r.trades)]));
  return (rows.data as WorkspaceRow[]).map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    kind: r.kind,
    position: r.position,
    archived: !!r.archived_at,
    createdAt: r.created_at,
    trades: count.get(r.id) ?? 0,
  }));
}

/**
 * The workspace the journal shows: the one last chosen (remembered in a cookie), or else the first
 * one that isn't archived. Someone with none yet gets "Main Strategy".
 */
export async function getActiveWorkspace(): Promise<{ active: TradeWorkspace; workspaces: TradeWorkspace[] }> {
  let workspaces = await listWorkspaces();
  if (!workspaces.length) {
    await createWorkspace({ name: DEFAULT_WORKSPACE_NAME, description: null, kind: null, copyFrom: null }).catch(() => null); // a parallel first visit may win
    workspaces = await listWorkspaces();
    if (!workspaces.length) throw new Error("Couldn't create your first workspace");
  }
  const chosen = (await cookies()).get(WORKSPACE_COOKIE)?.value;
  const active = workspaces.find((w) => w.id === chosen && !w.archived) ?? workspaces.find((w) => !w.archived) ?? workspaces[0];
  return { active, workspaces };
}

export async function getWorkspace(id: string): Promise<TradeWorkspace> {
  const w = (await listWorkspaces()).find((x) => x.id === id);
  if (!w) throw new Error("That workspace no longer exists");
  return w;
}

const DUPLICATE_WORKSPACE = { "23505": "You already have a workspace with that name" };

/** A new, empty workspace. With copyFrom, its trade properties start as a copy of that workspace's (never its trades). */
export async function createWorkspace(w: { name: string; description: string | null; kind: string | null; copyFrom: string | null }): Promise<string> {
  const { supabase } = await client();
  const { data, error } = await supabase.rpc("create_trade_workspace", { p_name: w.name, p_description: w.description, p_kind: w.kind, p_copy_from: w.copyFrom });
  if (error) fail(error, DUPLICATE_WORKSPACE);
  return data as string;
}

export async function updateWorkspace(id: string, patch: Partial<{ name: string; description: string | null; kind: string | null; archived: boolean }>) {
  const { user, supabase } = await client();
  if (patch.archived) await keepOneActive(id);
  const row: Record<string, unknown> = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.description !== undefined) row.description = patch.description;
  if (patch.kind !== undefined) row.kind = patch.kind;
  if (patch.archived !== undefined) row.archived_at = patch.archived ? new Date().toISOString() : null;
  const { data, error } = await supabase.from("trade_workspaces").update(row).eq("id", id).eq("user_id", user.id).select("id");
  if (error) fail(error, DUPLICATE_WORKSPACE);
  if (!data?.length) throw new Error("That workspace no longer exists");
}

/** Delete a workspace with all its trades and properties (the app confirms first) */
export async function deleteWorkspace(id: string) {
  const { user, supabase } = await client();
  await keepOneActive(id);
  const { data, error } = await supabase.from("trade_workspaces").delete().eq("id", id).eq("user_id", user.id).select("id");
  if (error) fail(error);
  if (!data?.length) throw new Error("That workspace no longer exists");
}

/** The journal always keeps at least one workspace that isn't archived */
async function keepOneActive(id: string) {
  const all = await listWorkspaces();
  const target = all.find((w) => w.id === id);
  if (target && !target.archived && !all.some((w) => w.id !== id && !w.archived)) throw new Error("Keep at least one active workspace. Create another one first.");
}

/** Reorder workspaces (the switcher lists them in this order) */
export async function reorderWorkspaces(ids: string[]) {
  const { user, supabase } = await client();
  const res = await Promise.all(ids.map((id, position) => supabase.from("trade_workspaces").update({ position }).eq("id", id).eq("user_id", user.id)));
  const err = res.find((r) => r.error)?.error;
  if (err) fail(err);
}

/* ---------------------------------- Trades ---------------------------------- */

const PAGE = 1000; // Supabase returns at most 1000 rows per request: read in pages

/** One workspace's trades in a date range (inclusive; null = no bound), oldest first, with their options */
export async function getTrades(workspaceId: string, from: string | null, to: string | null): Promise<Trade[]> {
  const { user, supabase } = await client();
  const out: Trade[] = [];
  for (let page = 0; page < 50; page++) {
    let q = supabase.from("trades").select(COLUMNS).eq("user_id", user.id).eq("workspace_id", workspaceId);
    if (from) q = q.gte("date", from);
    if (to) q = q.lte("date", to);
    const { data, error } = await q.order("date").order("created_at").range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) fail(error);
    out.push(...(data as unknown as Row[]).map(toTrade));
    if (!data || data.length < PAGE) break;
  }
  return out;
}

/** Every trade in a workspace, lightly (number, date, result…): lifetime stats, trade-number spans and month comparison */
export async function getTradeLites(workspaceId: string): Promise<TradeLite[]> {
  const { user, supabase } = await client();
  const out: TradeLite[] = [];
  type LiteRow = { seq: number; date: string; outcome: Outcome; result_r: number | string; expected_r: number | string | null; followed_plan: boolean | null; created_at: string };
  for (let page = 0; page < 50; page++) {
    const { data, error } = await supabase
      .from("trades")
      .select("seq, date, outcome, result_r, expected_r, followed_plan, created_at")
      .eq("user_id", user.id)
      .eq("workspace_id", workspaceId)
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

/** Create (id null, into workspaceId) or edit a trade and its options, in one transaction. An edited trade stays in its workspace. */
export async function saveTrade(id: string | null, t: TradeInput, workspaceId: string): Promise<string> {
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
    p_workspace: workspaceId,
  });
  if (error) fail(error, { "23514": "Check the result: a win needs a positive R and a loss a negative one." });
  return data as string;
}

export async function deleteTrade(id: string) {
  const { user, supabase } = await client();
  const { error } = await supabase.from("trades").delete().eq("id", id).eq("user_id", user.id);
  if (error) fail(error);
}

/* ------------------------------- Bulk actions ------------------------------- */

// Ids per request: keeps each request's address short (a uuid filter is ~37 characters per id)
const ID_CHUNK = 150;
const chunks = <T,>(list: T[], size = ID_CHUNK) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size));

/**
 * The full records of these trades, read fresh from the database: yours, in this workspace only.
 * Ids that aren't (another workspace, someone else's, deleted meanwhile) simply aren't returned.
 */
export async function getTradesByIds(workspaceId: string, ids: string[]): Promise<Trade[]> {
  const { user, supabase } = await client();
  const out: Trade[] = [];
  for (const part of chunks(ids)) {
    const { data, error } = await supabase.from("trades").select(COLUMNS).eq("user_id", user.id).eq("workspace_id", workspaceId).in("id", part);
    if (error) fail(error);
    out.push(...(data as unknown as Row[]).map(toTrade));
  }
  return out;
}

/**
 * Delete these trades: only yours, only in this workspace (anything else is left alone and
 * reported as not found). Their property links go with them (cascade). Done in batches; a batch
 * that fails is reported with its reason and the others still go ahead.
 */
export async function deleteTrades(workspaceId: string, ids: string[]): Promise<{ deleted: string[]; notFound: string[]; failed: { ids: string[]; reason: string }[] }> {
  const { user, supabase } = await client();
  const deleted: string[] = [];
  const failed: { ids: string[]; reason: string }[] = [];
  for (const part of chunks(ids)) {
    const { data, error } = await supabase.from("trades").delete().eq("user_id", user.id).eq("workspace_id", workspaceId).in("id", part).select("id");
    if (error) failed.push({ ids: part, reason: error.message });
    else deleted.push(...(data as { id: string }[]).map((r) => r.id));
  }
  const done = new Set([...deleted, ...failed.flatMap((f) => f.ids)]);
  return { deleted, notFound: ids.filter((id) => !done.has(id)), failed };
}

/** Number a workspace's trades again in date order (#1 = oldest). Returns how many numbers changed. */
export async function renumberTrades(workspaceId: string): Promise<number> {
  const { supabase } = await client();
  const { data, error } = await supabase.rpc("renumber_trades", { p_workspace: workspaceId });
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

/**
 * A workspace's categories and options. A workspace that has none yet (created without copying
 * another one's) gets the starting set once; after that it's all the user's.
 */
export async function getConfig(workspace: TradeWorkspace): Promise<TradeConfig> {
  const { user, supabase } = await client();
  // Taken before reading, so a change saved after this moment always counts as newer
  const loadedAt = Date.now();
  const read = () =>
    Promise.all([
      supabase.from("trade_categories").select("id, key, name, multi, section, outcome_only, position, archived_at").eq("user_id", user.id).eq("workspace_id", workspace.id).order("position").order("created_at"),
      supabase.from("trade_options").select("id, category_id, value, color, position, archived_at").eq("user_id", user.id).eq("workspace_id", workspace.id).order("position").order("created_at"),
    ]);
  let [cats, opts] = await read();
  if (cats.error) fail(cats.error);
  if (opts.error) fail(opts.error);

  if (!cats.data.length) {
    const ins = await supabase
      .from("trade_categories")
      .insert(DEFAULT_CATEGORIES.map((c, position) => ({ user_id: user.id, workspace_id: workspace.id, key: c.key, name: c.name, multi: !!c.multi, section: c.section, outcome_only: c.outcomeOnly ?? null, position })))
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
  return { workspace, categories: (cats.data as CategoryRow[]).map(toCategory), options: (opts.data as OptionRow[]).map(toOption), loadedAt };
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

export async function insertCategory(workspaceId: string, c: { name: string; multi: boolean; section: FormSection; outcomeOnly: Outcome | null }) {
  const { user, supabase } = await client();
  const { data: last } = await supabase.from("trade_categories").select("position").eq("user_id", user.id).eq("workspace_id", workspaceId).order("position", { ascending: false }).limit(1);
  const position = ((last as { position: number }[] | null)?.[0]?.position ?? -1) + 1;
  const { data, error } = await supabase
    .from("trade_categories")
    .insert({ user_id: user.id, workspace_id: workspaceId, name: c.name, multi: c.multi, section: c.section, outcome_only: c.outcomeOnly, position })
    .select("id")
    .single();
  if (error) fail(error, { ...DUPLICATE_CATEGORY, "23503": "That workspace no longer exists" });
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
