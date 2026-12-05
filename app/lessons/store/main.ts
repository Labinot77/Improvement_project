import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/user/getUser_server";
import type { Lesson, LessonCategory, LessonImpact } from "@/types/lessons";
import type { LessonFormValues } from "@/app/lessons/components/Form_modal";

// Table: lessons (id, user_id, title, body, category, impact, date, created_at)

type Row = {
  id: string;
  title: string;
  body: string | null;
  category: string;
  impact: string;
  date: string;
  created_at: string;
};

// DB row -> Lesson
export function toLesson(r: Row): Lesson {
  return {
    id: r.id,
    title: r.title,
    body: r.body ?? "",
    category: r.category as LessonCategory,
    impact: r.impact as LessonImpact,
    date: r.date,
    createdAt: r.created_at,
  };
}

/** Lessons loaded up front. Category, search and paging then happen in the browser. */
export const LIST_LIMIT = 1000;
const COLS = "id, title, body, category, impact, date, created_at";

/** Lessons newest first, `LIST_LIMIT` at a time from `offset`, and how many there are in all */
export async function getLessons(offset = 0): Promise<{ lessons: Lesson[]; total: number }> {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  const supabase = await createClient();
  const { data, count, error } = await supabase
    .from("lessons")
    .select(COLS, { count: "exact" })
    .eq("user_id", user.id)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false })
    .range(offset, offset + LIST_LIMIT - 1);
  if (error) throw new Error(error.message);
  return { lessons: (data as Row[]).map(toLesson), total: count ?? data.length };
}

// Totals for the header: lesson count and distinct categories
export async function getLessonStats() {
  const user = await getUser();
  if (!user) return { total: 0, categoryCount: 0 };
  const supabase = await createClient();
  const { data } = await supabase.from("lessons").select("category").eq("user_id", user.id);
  const rows = data ?? [];
  return { total: rows.length, categoryCount: new Set(rows.map((r) => r.category)).size };
}

// Insert, or update when an id is given
export async function writeLesson(id: string | undefined, v: LessonFormValues) {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  const supabase = await createClient();
  const row = { title: v.title, body: v.body, category: v.category, impact: v.impact, date: v.date };
  const { error } = id
    ? await supabase.from("lessons").update(row).eq("id", id).eq("user_id", user.id)
    : await supabase.from("lessons").insert({ ...row, user_id: user.id });
  if (error) throw new Error(error.message);
}

// Delete a lesson (own rows only)
export async function deleteLesson(id: string) {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  const supabase = await createClient();
  const { error } = await supabase.from("lessons").delete().eq("id", id).eq("user_id", user.id);
  if (error) throw new Error(error.message);
}

// Most recent lesson (dashboard)
/** Most recent lessons, newest first (dashboard "latest reflections"). */
export async function getRecentLessons(limit = 3): Promise<Lesson[]> {
  const user = await getUser();
  if (!user) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("lessons")
    .select("id, title, body, category, impact, date, created_at")
    .eq("user_id", user.id)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => toLesson(r as Row));
}

export async function getLatestLesson(): Promise<Lesson | null> {
  return (await getRecentLessons(1))[0] ?? null;
}
