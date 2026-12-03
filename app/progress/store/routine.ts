import "server-only";
import { subDays } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/user/getUser_server";
import { formatDate } from "@/lib/mics/date";
import type { RoutineChecks, RoutineItem } from "@/types/Routine/routine";

// Tables (supabase/routine.sql): routine_items (id, user_id, weekday, title, position)
// and routine_checks (item_id, user_id, date). RLS limits both to the owner.

// All routine items plus the checks from the last `days` days
export async function getRoutine(days = 70): Promise<{ items: RoutineItem[]; checks: RoutineChecks; error: string | null }> {
  const user = await getUser();
  if (!user) return { items: [], checks: {}, error: null };

  const supabase = await createClient();
  const [items, checks] = await Promise.all([
    supabase
      .from("routine_items")
      .select("id, weekday, title, position")
      .eq("user_id", user.id)
      .order("weekday")
      .order("position")
      .order("created_at"),
    supabase
      .from("routine_checks")
      .select("item_id, date")
      .eq("user_id", user.id)
      .gte("date", formatDate(subDays(new Date(), days))),
  ]);
  const error = items.error?.message ?? checks.error?.message ?? null;
  if (error) return { items: [], checks: {}, error };

  const byItem: RoutineChecks = {};
  for (const c of checks.data ?? []) (byItem[c.item_id] ??= []).push(c.date);
  return { items: (items.data ?? []) as RoutineItem[], checks: byItem, error: null };
}

// Add one title to several weekdays (one row each, so each day can be removed on its own)
export async function insertRoutineItems(title: string, weekdays: number[]) {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("routine_items")
    .select("weekday, title, position")
    .eq("user_id", user.id)
    .in("weekday", weekdays);
  const rows = existing ?? [];

  // Skip days that already have it; put it at the end of the others
  const days = weekdays.filter((d) => !rows.some((r) => r.weekday === d && r.title.toLowerCase() === title.toLowerCase()));
  if (!days.length) return;
  const next = (d: number) => 1 + Math.max(-1, ...rows.filter((r) => r.weekday === d).map((r) => r.position));

  const { error } = await supabase
    .from("routine_items")
    .insert(days.map((weekday) => ({ user_id: user.id, weekday, title, position: next(weekday) })));
  if (error) throw new Error(error.message);
}

export async function deleteRoutineItem(id: string) {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  const supabase = await createClient();
  const { error } = await supabase.from("routine_items").delete().eq("id", id).eq("user_id", user.id);
  if (error) throw new Error(error.message);
}

export async function setRoutineCheck(itemId: string, date: string, done: boolean) {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  const supabase = await createClient();
  const { error } = done
    ? await supabase.from("routine_checks").upsert({ item_id: itemId, user_id: user.id, date }, { onConflict: "item_id,date" })
    : await supabase.from("routine_checks").delete().eq("item_id", itemId).eq("date", date).eq("user_id", user.id);
  if (error) throw new Error(error.message);
}

/** Save a new order for one weekday's items (position = index in `ids`). */
export async function setRoutineOrder(weekday: number, ids: string[]) {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  const supabase = await createClient();
  const results = await Promise.all(
    ids.map((id, position) =>
      supabase.from("routine_items").update({ position }).eq("id", id).eq("user_id", user.id).eq("weekday", weekday),
    ),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) throw new Error(failed.error.message);
}
