import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/user/getUser_server";
import { DEFAULT_CATEGORY } from "@/constants/progress/template";
import { TASK_COLUMNS, scheduleOf } from "@/app/progress/store/main";
import { ACTIVITY_COLUMNS, toActivity } from "@/app/activity/store/main";
import { toSleepEntry } from "@/app/sleep/store/main";
import { toEntry } from "@/app/journal/store/main";
import { toLesson } from "@/app/lessons/store/main";
import type { CalendarData, Occasion, OccasionInput } from "@/types/calendar";
import type { TodoTask } from "@/types/Progress/progress";
import type { RoutineChecks } from "@/types/Routine/routine";

/*
 * The calendar's read side. It queries each section's own table for a date range
 * and returns those records as they are (no copies anywhere), so whatever you change
 * in To-do, Physical Activity, Sleep, Journal or Lessons is what the calendar shows.
 */

type TaskDayRow = {
  date: string;
  tasks:
    | {
        id: string;
        title: string;
        description: string | null;
        category: string | null;
        completed: boolean | null;
        created_at: string;
        priority: number | null;
        all_day: boolean | null;
        start_time: string | null;
        end_time: string | null;
        end_date: string | null;
      }[]
    | null;
};

const OCCASION_COLUMNS = "id, title, description, kind, month, day, year, yearly";

const empty = (from: string, to: string, error: string | null): CalendarData => ({
  from,
  to,
  tasks: [],
  activities: [],
  sleep: [],
  journal: [],
  lessons: [],
  occasions: [],
  routine: { items: [], checks: {} },
  error,
});

/** Every record dated between `from` and `to` (inclusive), from all sections at once */
export async function getCalendarData(from: string, to: string): Promise<CalendarData> {
  const user = await getUser();
  if (!user) return empty(from, to, "Not signed in");
  const supabase = await createClient();

  // Tasks that start before the range but run into it (multi-day) are fetched separately
  const [tasks, spanning, activities, sleep, journal, lessons, occasions, routineItems, routineChecks] = await Promise.all([
    supabase.from("days").select(`date, tasks(${TASK_COLUMNS})`).eq("user_id", user.id).gte("date", from).lte("date", to),
    supabase
      .from("days")
      .select(`date, tasks!inner(${TASK_COLUMNS})`)
      .eq("user_id", user.id)
      .lt("date", from)
      .gte("tasks.end_date", from),
    supabase.from("activities").select(ACTIVITY_COLUMNS).eq("user_id", user.id).gte("date", from).lte("date", to).order("created_at"),
    supabase.from("sleep_entries").select("id, date, bedtime, wake_time, duration_hours, notes, created_at").eq("user_id", user.id).gte("date", from).lte("date", to),
    supabase.from("journal_entries").select("*").eq("user_id", user.id).gte("date", from).lte("date", to).order("created_at"),
    supabase.from("lessons").select("id, title, body, category, impact, date, created_at").eq("user_id", user.id).gte("date", from).lte("date", to).order("created_at"),
    // Occasions are few and repeat yearly: load them all, the calendar places them per year
    supabase.from("occasions").select(OCCASION_COLUMNS).eq("user_id", user.id).order("month").order("day"),
    supabase.from("routine_items").select("id, weekday, title, position").eq("user_id", user.id).order("weekday").order("position"),
    supabase.from("routine_checks").select("item_id, date").eq("user_id", user.id).gte("date", from).lte("date", to),
  ]);

  const failed = [tasks, spanning, activities, sleep, journal, lessons, occasions, routineItems, routineChecks].find((r) => r.error);
  if (failed?.error) return empty(from, to, failed.error.message);

  const taskList: TodoTask[] = ([...(spanning.data ?? []), ...(tasks.data ?? [])] as TaskDayRow[]).flatMap((d) =>
    [...(d.tasks ?? [])]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((t) => ({
        id: t.id,
        title: t.title,
        description: t.description ?? "",
        category: t.category ?? DEFAULT_CATEGORY,
        completed: !!t.completed,
        date: d.date,
        ...scheduleOf(t),
      })),
  );

  const checks: RoutineChecks = {};
  for (const c of (routineChecks.data ?? []) as { item_id: string; date: string }[]) (checks[c.item_id] ??= []).push(c.date);

  return {
    from,
    to,
    tasks: taskList,
    activities: ((activities.data ?? []) as Parameters<typeof toActivity>[0][]).map(toActivity),
    sleep: ((sleep.data ?? []) as Parameters<typeof toSleepEntry>[0][]).map(toSleepEntry),
    journal: ((journal.data ?? []) as Parameters<typeof toEntry>[0][]).map(toEntry),
    lessons: ((lessons.data ?? []) as Parameters<typeof toLesson>[0][]).map(toLesson),
    occasions: (occasions.data ?? []) as Occasion[],
    routine: { items: (routineItems.data ?? []) as CalendarData["routine"]["items"], checks },
    error: null,
  };
}

/* --------------------------------- Search --------------------------------- */

export type SearchHit = { kind: "task" | "activity" | "journal" | "lesson"; id: string; date: string; title: string; detail: string };

const clean = (q: string) => q.replace(/[,()%*\\]/g, " ").trim().slice(0, 60);

/** Find records across all sections (newest first, a few per type) */
export async function searchCalendar(q: string): Promise<SearchHit[]> {
  const user = await getUser();
  const term = clean(q);
  if (!user || term.length < 2) return [];
  const supabase = await createClient();
  const like = `%${term}%`;

  const [tasks, activities, journal, lessons] = await Promise.all([
    supabase.from("tasks").select("id, title, description, days!inner(date, user_id)").eq("days.user_id", user.id).or(`title.ilike.${like},description.ilike.${like}`).limit(8),
    supabase.from("activities").select("id, date, type, workout_name, notes").eq("user_id", user.id).or(`workout_name.ilike.${like},type.ilike.${like},notes.ilike.${like}`).order("date", { ascending: false }).limit(6),
    supabase.from("journal_entries").select("id, date, content, prompt").eq("user_id", user.id).or(`content.ilike.${like},prompt.ilike.${like}`).order("date", { ascending: false }).limit(6),
    supabase.from("lessons").select("id, date, title, body").eq("user_id", user.id).or(`title.ilike.${like},body.ilike.${like}`).order("date", { ascending: false }).limit(6),
  ]);

  const snippet = (s: string | null | undefined) => {
    const text = (s ?? "").replace(/\s+/g, " ");
    const i = text.toLowerCase().indexOf(term.toLowerCase());
    return i < 0 ? text.slice(0, 80) : `${i > 20 ? "…" : ""}${text.slice(Math.max(0, i - 20), i + 60)}`;
  };

  type TaskHit = { id: string; title: string; description: string | null; days?: { date: string } | { date: string }[] | null };
  return [
    ...((tasks.data ?? []) as TaskHit[]).map((t) => ({
      kind: "task" as const,
      id: t.id,
      date: (Array.isArray(t.days) ? t.days[0]?.date : t.days?.date) ?? "",
      title: t.title,
      detail: snippet(t.description),
    })),
    ...(activities.data ?? []).map((a) => ({ kind: "activity" as const, id: a.id, date: a.date, title: a.workout_name ?? a.type, detail: snippet(a.notes) })),
    ...(journal.data ?? []).map((j) => ({ kind: "journal" as const, id: j.id, date: j.date, title: j.prompt || "Journal entry", detail: snippet(j.content) })),
    ...(lessons.data ?? []).map((l) => ({ kind: "lesson" as const, id: l.id, date: l.date, title: l.title, detail: snippet(l.body) })),
  ].filter((h) => h.date);
}

/* ----------------------------- Moving records ----------------------------- */

async function client() {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  return { user, supabase: await createClient() };
}

export async function setActivityDate(id: string, date: string) {
  const { user, supabase } = await client();
  const { error } = await supabase.from("activities").update({ date }).eq("id", id).eq("user_id", user.id);
  if (error) throw new Error(error.message);
}

/* -------------------------------- Occasions -------------------------------- */

export async function insertOccasion(o: OccasionInput) {
  const { user, supabase } = await client();
  const { error } = await supabase.from("occasions").insert({ user_id: user.id, ...o });
  if (error) throw new Error(error.message);
}

export async function updateOccasion(id: string, o: OccasionInput) {
  const { user, supabase } = await client();
  const { data, error } = await supabase.from("occasions").update(o).eq("id", id).eq("user_id", user.id).select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error("That occasion no longer exists");
}

export async function deleteOccasion(id: string) {
  const { user, supabase } = await client();
  const { error } = await supabase.from("occasions").delete().eq("id", id).eq("user_id", user.id);
  if (error) throw new Error(error.message);
}
