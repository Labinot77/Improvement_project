import "server-only";
import { subDays } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/user/getUser_server";
import { formatDate, today } from "@/lib/mics/date";
import { DEFAULT_CATEGORY, MAX_UPCOMING } from "@/constants/progress/template";
import { computeProgressStats, type TasksByDate } from "@/app/progress/data/stats";
import type { ProgressStats, TodoTask } from "@/types/Progress/progress";

// Tables: days (id, user_id, date, created_at) -> tasks (id, day_id, title,
// description, category, completed, created_at). `days` has no RLS, so every
// query on it is scoped to the user; RLS on `tasks` covers the rest.

type TaskRow = {
  priority?: number | null;
  all_day?: boolean | null;
  start_time?: string | null;
  end_time?: string | null;
  end_date?: string | null;
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  completed: boolean | null;
  created_at: string;
};

type DayRow = { date: string; tasks: TaskRow[] | null };

const hhmm = (t: string | null | undefined) => (t ? t.slice(0, 5) : null);

/** Scheduling fields of a task row (older rows without times are all-day) */
export function scheduleOf(r: Pick<TaskRow, "priority" | "all_day" | "start_time" | "end_time" | "end_date">) {
  const timed = r.all_day === false && !!r.start_time && !!r.end_time;
  return {
    priority: r.priority ?? null,
    allDay: !timed,
    startTime: timed ? hhmm(r.start_time) : null,
    endTime: timed ? hhmm(r.end_time) : null,
    endDate: r.end_date ?? null,
  };
}

/** Columns for a task, shared by To-do, the overview and the calendar */
export const TASK_COLUMNS = "id, title, description, category, completed, created_at, priority, all_day, start_time, end_time, end_date";

// DB row -> TodoTask
function toTask(date: string, r: TaskRow): TodoTask {
  return {
    id: r.id,
    title: r.title,
    description: r.description ?? "",
    category: r.category ?? DEFAULT_CATEGORY,
    completed: !!r.completed,
    date,
    ...scheduleOf(r),
  };
}

// Tasks grouped by date, in creation order (rows don't jump when toggled)
function groupByDate(rows: DayRow[]) {
  const map: Record<string, TodoTask[]> = {};
  for (const r of rows) {
    const tasks = [...(r.tasks ?? [])]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((t) => toTask(r.date, t));
    // Duplicate day rows for one date are merged
    map[r.date] = [...(map[r.date] ?? []), ...tasks];
  }
  return map;
}

export type TodosData = {
  todayTasks: TodoTask[];
  upcoming: TodoTask[];
  stats: ProgressStats | null;
  error: string | null;
};

// Today, upcoming and insight stats for the Progress page
export async function getTodosData(): Promise<TodosData> {
  const empty = { todayTasks: [], upcoming: [], stats: null };

  const user = await getUser();
  if (!user) return { ...empty, error: "Not signed in" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("days")
    .select(`date, tasks(${TASK_COLUMNS})`)
    .eq("user_id", user.id)
    .gte("date", formatDate(subDays(new Date(), 366)))
    .order("date");
  if (error) return { ...empty, error: error.message };

  const todayKey = today();
  const byDate = groupByDate((data ?? []) as DayRow[]);
  const dates = Object.keys(byDate).sort();

  // Stats only look at today and the past
  const history: TasksByDate = Object.fromEntries(
    dates.filter((d) => d <= todayKey).map((d) => [d, byDate[d]]),
  );

  return {
    todayTasks: byDate[todayKey] ?? [],
    upcoming: dates
      .filter((d) => d > todayKey)
      .flatMap((d) => byDate[d])
      .slice(0, MAX_UPCOMING),
    stats: computeProgressStats(history),
    error: null,
  };
}

// Day row id for a date (created if missing)
async function ensureDay(date: string) {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");

  const supabase = await createClient();
  const { data: existing, error } = await supabase
    .from("days")
    .select("id")
    .eq("user_id", user.id)
    .eq("date", date)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (existing) return existing.id as string;

  const { data: created, error: insertError } = await supabase
    .from("days")
    .insert({ user_id: user.id, date })
    .select("id")
    .single();
  if (insertError) throw new Error(insertError.message);
  return created.id as string;
}

type TaskFields = Pick<TodoTask, "date" | "title" | "description" | "category"> &
  Pick<TodoTask, "priority" | "allDay" | "startTime" | "endTime" | "endDate">;

// TodoTask schedule -> columns (all-day clears the times)
function scheduleRow(t: Partial<TaskFields>) {
  const row: Record<string, unknown> = {};
  if (t.allDay !== undefined) {
    row.all_day = t.allDay;
    row.start_time = t.allDay ? null : (t.startTime ?? null);
    row.end_time = t.allDay ? null : (t.endTime ?? null);
  }
  if (t.endDate !== undefined) row.end_date = t.endDate;
  return row;
}

// Insert a task on a date
export async function insertTask(task: TaskFields) {
  const dayId = await ensureDay(task.date);
  const supabase = await createClient();
  const { error } = await supabase.from("tasks").insert({
    day_id: dayId,
    title: task.title,
    description: task.description,
    category: task.category,
    priority: task.priority ?? null,
    ...scheduleRow({ allDay: task.allDay ?? true, startTime: task.startTime, endTime: task.endTime, endDate: task.endDate ?? null }),
    completed: false,
  });
  if (error) throw new Error(error.message);
}

// Edit a task in place (moving it to another date re-points it at that date's day row)
export async function updateTask(id: string, patch: Partial<TaskFields>) {
  const supabase = await createClient();
  const row: Record<string, unknown> = {};
  if (patch.date !== undefined) row.day_id = await ensureDay(patch.date);
  if (patch.title !== undefined) row.title = patch.title;
  if (patch.description !== undefined) row.description = patch.description;
  if (patch.category !== undefined) row.category = patch.category;
  if (patch.priority !== undefined) row.priority = patch.priority;
  Object.assign(row, scheduleRow(patch));
  const { data, error } = await supabase.from("tasks").update(row).eq("id", id).select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error("That task no longer exists");
}

// Set a task's completion
export async function updateTaskCompleted(id: string, completed: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.from("tasks").update({ completed }).eq("id", id);
  if (error) throw new Error(error.message);
}

// Delete a task
export async function deleteTask(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("tasks").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/** A task's current date and end date (to move it without changing its length) */
export async function getTaskSpan(id: string): Promise<{ date: string; endDate: string | null } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("tasks").select("end_date, days(date)").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const day = Array.isArray(data.days) ? data.days[0] : (data.days as { date: string } | null);
  return day ? { date: day.date, endDate: data.end_date } : null;
}
