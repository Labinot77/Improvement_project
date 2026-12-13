import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/user/getUser_server";
import { DEFAULT_CATEGORY } from "@/constants/progress/template";
import { addDaysISO, occursOn } from "@/lib/recurrence";
import { computeProgressStats, type TasksByDate } from "@/app/progress/data/stats";
import {
  SERIES_COLUMNS,
  TASK_COLUMNS,
  expandTasks,
  recurrenceOf,
  rowToTask,
  seriesToView,
  type DatedRow,
  type SeriesRow,
  type TaskRow,
} from "@/app/progress/data/occurrences";
import type { DeleteScope, ProgressStats, TaskReminder, TaskSeries, TodoTask } from "@/types/Progress/progress";
export type { DeleteScope };
import type { Recurrence } from "@/lib/recurrence";
import { deviceTimeZone, todayIn, validTimeZone } from "@/lib/user/today";

/*
 * Tasks, one model for everything (non-negotiables are tasks with a flag).
 *
 * Tables (supabase/tasks_unified.sql):
 *   days (id, user_id, date) -> tasks: one-off tasks, and the per-occurrence state of recurring
 *     tasks (series_id + occurrence_date; completed / detached = edited on its own / cancelled)
 *   task_series: recurring tasks' definitions; occurrences are calculated (data/occurrences.ts)
 * `days` has no RLS, so every query on it is scoped to the user; RLS covers the rest.
 */

async function client() {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  return { user, supabase: await createClient() };
}

const one = <T,>(v: T | T[] | null | undefined): T | undefined => (Array.isArray(v) ? v[0] : (v ?? undefined));

/* ---------------------------------- Today ---------------------------------- */

/** The user's own "today": in their saved time zone (notification settings), else their device's, else the server's */
export async function userToday(): Promise<{ today: string; timeZone: string | null }> {
  const { user, supabase } = await client();
  const { data } = await supabase.from("notification_settings").select("time_zone").eq("user_id", user.id).maybeSingle();
  const timeZone = validTimeZone(data?.time_zone as string | undefined) ?? (await deviceTimeZone());
  return { today: todayIn(timeZone), timeZone };
}

/* ---------------------------------- Reads ---------------------------------- */

/** Every task and occurrence between from and to (inclusive), sorted */
export async function loadTasks(from: string, to: string): Promise<TodoTask[]> {
  const { user, supabase } = await client();
  type DayWithTasks = { date: string; tasks: TaskRow[] | null };
  const [inRange, spanning, series, occurrences] = await Promise.all([
    supabase.from("days").select(`date, tasks(${TASK_COLUMNS})`).eq("user_id", user.id).gte("date", from).lte("date", to),
    // Multi-day one-off tasks that start before the range but run into it
    supabase.from("days").select(`date, tasks!inner(${TASK_COLUMNS})`).eq("user_id", user.id).lt("date", from).gte("tasks.end_date", from),
    supabase
      .from("task_series")
      .select(SERIES_COLUMNS)
      .eq("user_id", user.id)
      .lte("start_date", to)
      .or(`until.is.null,until.gte.${from}`)
      .order("position")
      .order("created_at"),
    // Occurrences in the range that have their own row, wherever that row is dated now
    supabase.from("tasks").select(TASK_COLUMNS).eq("user_id", user.id).not("series_id", "is", null).gte("occurrence_date", from).lte("occurrence_date", to),
  ]);
  const failed = [inRange, spanning, series, occurrences].find((r) => r.error);
  if (failed?.error) throw new Error(failed.error.message);

  const rows: DatedRow[] = ([...(spanning.data ?? []), ...(inRange.data ?? [])] as DayWithTasks[]).flatMap((d) =>
    [...(d.tasks ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((row) => ({ date: d.date, row })),
  );
  return expandTasks(rows, (series.data ?? []) as SeriesRow[], (occurrences.data ?? []) as TaskRow[], from, to);
}

/** Every recurring task, with its next occurrence */
export async function listSeries(today: string): Promise<TaskSeries[]> {
  const { user, supabase } = await client();
  const { data, error } = await supabase.from("task_series").select(SERIES_COLUMNS).eq("user_id", user.id).order("position").order("created_at");
  if (error) throw new Error(error.message);
  return ((data ?? []) as SeriesRow[]).map((s) => seriesToView(s, today));
}

/** One-off tasks not done yet, any date (the "All" view) */
async function openOneOffs(): Promise<TodoTask[]> {
  const { user, supabase } = await client();
  const { data, error } = await supabase
    .from("tasks")
    .select(`${TASK_COLUMNS}, days!inner(date)`)
    .eq("user_id", user.id)
    .is("series_id", null)
    .or("completed.is.null,completed.eq.false")
    .limit(500);
  if (error) throw new Error(error.message);
  return ((data ?? []) as (TaskRow & { days: { date: string } | { date: string }[] })[])
    .map((r) => rowToTask(one(r.days)!.date, r))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export type TodosData = {
  today: string;
  /** Today's tasks and occurrences */
  todayTasks: TodoTask[];
  /** The next 14 days */
  upcoming: TodoTask[];
  /** Overdue one-off tasks (before today, not done) */
  overdue: TodoTask[];
  /** Done in the last 30 days, newest first */
  completed: TodoTask[];
  /** One-off tasks still to do (any date) */
  openTasks: TodoTask[];
  series: TaskSeries[];
  /** Non-negotiables this week (Monday to today): kept / due */
  mustWeek: { done: number; total: number };
  stats: ProgressStats | null;
  error: string | null;
};

const UPCOMING_DAYS = 14;

/** Everything the To-do page (and the overview) shows */
export async function getTodosData(): Promise<TodosData> {
  let today = "";
  try {
    ({ today } = await userToday());
    const historyFrom = addDaysISO(today, -366);
    const [tasks, series, openTasks] = await Promise.all([loadTasks(historyFrom, addDaysISO(today, UPCOMING_DAYS)), listSeries(today), openOneOffs()]);

    // Stats look at today and the past (occurrences not done count as not done)
    const history: TasksByDate = {};
    for (const t of tasks) if (t.date <= today) (history[t.date] ??= []).push({ title: t.title, category: t.category, completed: t.completed });

    const monday = addDaysISO(today, -((new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7));
    const weekMust = tasks.filter((t) => t.nonNegotiable && t.date >= monday && t.date <= today);

    return {
      today,
      mustWeek: { done: weekMust.filter((t) => t.completed).length, total: weekMust.length },
      todayTasks: tasks.filter((t) => t.date === today || (t.date < today && !!t.endDate && t.endDate >= today)),
      upcoming: tasks.filter((t) => t.date > today),
      overdue: openTasks.filter((t) => t.date < today && !(t.endDate && t.endDate >= today)),
      completed: tasks.filter((t) => t.completed && t.date <= today && t.date >= addDaysISO(today, -30)).reverse(),
      openTasks,
      series,
      stats: computeProgressStats(history),
      error: null,
    };
  } catch (err) {
    return { today, todayTasks: [], upcoming: [], overdue: [], completed: [], openTasks: [], series: [], mustWeek: { done: 0, total: 0 }, stats: null, error: err instanceof Error ? err.message : "Couldn't load tasks" };
  }
}

/* --------------------------------- Writes --------------------------------- */

export type TaskFields = {
  date: string;
  title: string;
  description: string;
  category: string;
  priority: number | null;
  allDay: boolean;
  startTime: string | null;
  endTime: string | null;
  endDate: string | null;
  nonNegotiable: boolean;
  reminder: TaskReminder | null;
};

export type RuleFields = Pick<Recurrence, "freq" | "interval" | "weekdays" | "monthDays" | "until" | "count">;

/**
 * Day row id for a date (created if missing). One row per user and date (unique index
 * `days_user_date`), so two saves at the same moment can't create a duplicate: the second insert
 * is ignored and the row the first one made is read back.
 */
async function ensureDay(date: string) {
  const { user, supabase } = await client();
  const find = () => supabase.from("days").select("id").eq("user_id", user.id).eq("date", date).maybeSingle();
  const { data: existing, error } = await find();
  if (error) throw new Error(error.message);
  if (existing) return existing.id as string;
  const { error: insertError } = await supabase.from("days").upsert({ user_id: user.id, date }, { onConflict: "user_id,date", ignoreDuplicates: true });
  if (insertError) throw new Error(insertError.message);
  const { data: created, error: readError } = await find();
  if (readError || !created) throw new Error(readError?.message ?? "Couldn't create the day.");
  return created.id as string;
}

function reminderColumns(r: TaskReminder | null) {
  if (!r) return { reminder_offset: null, reminder_days_before: 0, reminder_time: null };
  if ("offset" in r) return { reminder_offset: r.offset, reminder_days_before: 0, reminder_time: null };
  return { reminder_offset: null, reminder_days_before: r.daysBefore, reminder_time: r.time };
}

/** The fields shared by tasks and series, as columns */
function fieldColumns(t: Omit<TaskFields, "date" | "endDate">) {
  return {
    title: t.title,
    description: t.description,
    category: t.category,
    priority: t.priority,
    non_negotiable: t.nonNegotiable,
    all_day: t.allDay,
    start_time: t.allDay ? null : t.startTime,
    end_time: t.allDay ? null : t.endTime,
    ...reminderColumns(t.allDay || !t.startTime ? (t.reminder && "offset" in t.reminder ? null : t.reminder) : t.reminder),
  };
}

const ruleColumns = (r: RuleFields) => ({
  freq: r.freq,
  interval: r.interval,
  weekdays: r.weekdays,
  month_days: r.monthDays,
  until: r.until,
  count: r.count,
});

/** A new one-off task, or a new recurring task starting on fields.date */
export async function insertTask(fields: TaskFields, rule: RuleFields | null) {
  const { user, supabase } = await client();
  if (rule) {
    const { error } = await supabase.from("task_series").insert({ user_id: user.id, ...fieldColumns(fields), ...ruleColumns(rule), start_date: fields.date });
    if (error) throw new Error(error.message);
    return;
  }
  const dayId = await ensureDay(fields.date);
  const { error } = await supabase.from("tasks").insert({ user_id: user.id, day_id: dayId, ...fieldColumns(fields), end_date: fields.endDate, completed: false });
  if (error) throw new Error(error.message);
}

/** What a task id refers to: a row (maybe an occurrence's) or an occurrence without a row */
export type TaskRef =
  | { kind: "row"; id: string; seriesId: string | null; occurrenceDate: string | null; date: string; completed: boolean }
  | { kind: "occurrence"; seriesId: string; occurrenceDate: string };

const OCCURRENCE = /^s:([0-9a-f-]{36}):(\d{4}-\d{2}-\d{2})$/i;
const UUID = /^[0-9a-f-]{36}$/i;

export async function resolveTask(id: string): Promise<TaskRef> {
  const m = OCCURRENCE.exec(id);
  if (m) return { kind: "occurrence", seriesId: m[1], occurrenceDate: m[2] };
  if (!UUID.test(id)) throw new Error("Unknown task");
  const { user, supabase } = await client();
  const { data, error } = await supabase.from("tasks").select("id, series_id, occurrence_date, completed, days(date)").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("That task no longer exists");
  return { kind: "row", id, seriesId: data.series_id, occurrenceDate: data.occurrence_date, date: one(data.days as { date: string } | { date: string }[])!.date, completed: !!data.completed };
}

async function getSeries(id: string): Promise<SeriesRow> {
  const { user, supabase } = await client();
  const { data, error } = await supabase.from("task_series").select(SERIES_COLUMNS).eq("id", id).eq("user_id", user.id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("That recurring task no longer exists");
  return data as SeriesRow;
}

/**
 * Give an occurrence its own row (idempotent: one row per series + date), with `patch` applied.
 * New rows copy the series' fields, so they read sensibly on their own.
 */
async function upsertOccurrence(seriesId: string, occurrenceDate: string, patch: Record<string, unknown>, date?: string) {
  const { user, supabase } = await client();
  const s = await getSeries(seriesId);
  const { data: existing } = await supabase.from("tasks").select("id").eq("series_id", seriesId).eq("occurrence_date", occurrenceDate).eq("user_id", user.id).maybeSingle();
  if (existing) {
    const row: Record<string, unknown> = { ...patch };
    if (date) row.day_id = await ensureDay(date);
    const { error } = await supabase.from("tasks").update(row).eq("id", existing.id);
    if (error) throw new Error(error.message);
    return existing.id as string;
  }
  const { data, error } = await supabase
    .from("tasks")
    .insert({
      user_id: user.id,
      day_id: await ensureDay(date ?? occurrenceDate),
      title: s.title,
      description: s.description,
      category: s.category,
      priority: s.priority,
      non_negotiable: s.non_negotiable,
      all_day: s.all_day,
      start_time: s.start_time,
      end_time: s.end_time,
      reminder_offset: s.reminder_offset,
      reminder_days_before: s.reminder_days_before,
      reminder_time: s.reminder_time,
      series_id: seriesId,
      occurrence_date: occurrenceDate,
      completed: false,
      ...patch,
    })
    .select("id")
    .single();
  // Two taps at once: the other one created it; apply the patch to that row
  if (error?.code === "23505") return upsertOccurrence(seriesId, occurrenceDate, patch, date);
  if (error) throw new Error(error.message);
  return data.id as string;
}

/** Done / not done: a one-off task, or one occurrence (never the rest of the series) */
export async function setCompleted(id: string, completed: boolean) {
  const ref = await resolveTask(id);
  if (ref.kind === "occurrence") {
    const s = await getSeries(ref.seriesId);
    if (!occursOn(recurrenceOf(s), ref.occurrenceDate)) throw new Error("That date isn't part of this recurring task anymore");
    await upsertOccurrence(ref.seriesId, ref.occurrenceDate, { completed });
    return;
  }
  const { supabase } = await client();
  const { error } = await supabase.from("tasks").update({ completed }).eq("id", ref.id);
  if (error) throw new Error(error.message);
}

/** Edit a one-off task in place. With a rule it becomes recurring (starting on its date, keeping its completion). */
export async function updateTask(id: string, fields: TaskFields, rule: RuleFields | null) {
  const ref = await resolveTask(id);
  if (ref.kind !== "row" || ref.seriesId) throw new Error("Use the occurrence or series edit for recurring tasks");
  const { user, supabase } = await client();
  if (!rule) {
    const { data, error } = await supabase
      .from("tasks")
      .update({ ...fieldColumns(fields), end_date: fields.endDate, day_id: await ensureDay(fields.date) })
      .eq("id", id)
      .select("id");
    if (error) throw new Error(error.message);
    if (!data?.length) throw new Error("That task no longer exists");
    return;
  }
  const { data: series, error } = await supabase
    .from("task_series")
    .insert({ user_id: user.id, ...fieldColumns(fields), ...ruleColumns(rule), start_date: fields.date })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  // The task becomes the first occurrence (so a tick on it stays)
  const { error: linkError } = await supabase
    .from("tasks")
    .update({ ...fieldColumns(fields), end_date: null, day_id: await ensureDay(fields.date), series_id: series.id, occurrence_date: fields.date, detached: false })
    .eq("id", id);
  if (linkError) {
    await supabase.from("task_series").delete().eq("id", series.id);
    throw new Error(linkError.message);
  }
}

/** Edit only this occurrence: it keeps its own fields from now on (date and time can move) */
export async function updateOccurrence(id: string, fields: TaskFields) {
  const ref = await resolveTask(id);
  const seriesId = ref.kind === "occurrence" ? ref.seriesId : ref.seriesId;
  const occurrenceDate = ref.kind === "occurrence" ? ref.occurrenceDate : ref.occurrenceDate;
  if (!seriesId || !occurrenceDate) throw new Error("That isn't part of a recurring task");
  await upsertOccurrence(seriesId, occurrenceDate, { ...fieldColumns(fields), detached: true }, fields.date);
}

/**
 * Edit the whole recurring task: its fields and its rule. Occurrences edited on their own keep
 * their changes. With rule null it stops repeating after `fromDate` (the occurrence being edited).
 */
export async function updateSeries(id: string, fields: Omit<TaskFields, "date" | "endDate"> & { startDate: string }, rule: RuleFields | null, fromDate: string) {
  const ref = await resolveTask(id);
  const seriesId = ref.kind === "occurrence" ? ref.seriesId : ref.seriesId;
  if (!seriesId) throw new Error("That isn't part of a recurring task");
  const { user, supabase } = await client();
  const s = await getSeries(seriesId);
  const patch: Record<string, unknown> = { ...fieldColumns(fields) };
  if (rule) Object.assign(patch, ruleColumns(rule), { start_date: fields.startDate });
  else patch.until = fromDate < s.start_date ? s.start_date : fromDate;
  const { error } = await supabase.from("task_series").update(patch).eq("id", seriesId).eq("user_id", user.id);
  if (error) throw new Error(error.message);
  // Occurrence rows that only hold a tick follow the series' title (so lists read right)
  await supabase.from("tasks").update({ title: fields.title, category: fields.category, non_negotiable: fields.nonNegotiable }).eq("series_id", seriesId).eq("detached", false);
}


/**
 * Delete a one-off task, or for a recurring one: only this occurrence (the rest stay), this and
 * every later one (earlier ones and their ticks stay), or the whole series with its history.
 */
export async function deleteTask(id: string, scope: DeleteScope) {
  const ref = await resolveTask(id);
  const { user, supabase } = await client();
  const seriesId = ref.kind === "occurrence" ? ref.seriesId : ref.seriesId;
  const occurrenceDate = ref.kind === "occurrence" ? ref.occurrenceDate : ref.occurrenceDate;

  if (!seriesId || !occurrenceDate) {
    const { error } = await supabase.from("tasks").delete().eq("id", (ref as { id: string }).id).eq("user_id", user.id);
    if (error) throw new Error(error.message);
    return;
  }
  if (scope === "occurrence") {
    await upsertOccurrence(seriesId, occurrenceDate, { cancelled: true, completed: false });
    return;
  }
  const s = await getSeries(seriesId);
  if (scope === "series" || occurrenceDate <= s.start_date) {
    const { error } = await supabase.from("task_series").delete().eq("id", seriesId).eq("user_id", user.id);
    if (error) throw new Error(error.message);
    return;
  }
  // This and following: the series ends the day before; later occurrence rows go
  const { error } = await supabase.from("task_series").update({ until: addDaysISO(occurrenceDate, -1) }).eq("id", seriesId).eq("user_id", user.id);
  if (error) throw new Error(error.message);
  await supabase.from("tasks").delete().eq("series_id", seriesId).gte("occurrence_date", occurrenceDate).eq("user_id", user.id);
}

/**
 * Move a task by drag and drop: by the days between `from` (the day it was dragged from) and `to`,
 * so a multi-day task keeps its length. `time` (timeline) gives it a start and end time.
 * An occurrence of a recurring task moves on its own (the series stays as it is).
 */
export async function moveTask(id: string, from: string, to: string, time?: { start: string; end: string }) {
  const ref = await resolveTask(id);
  const shiftDays = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
  const timing = time ? { all_day: false, start_time: time.start, end_time: time.end } : {};
  if (ref.kind === "occurrence" || ref.seriesId) {
    const seriesId = ref.kind === "occurrence" ? ref.seriesId : ref.seriesId!;
    const occurrenceDate = ref.kind === "occurrence" ? ref.occurrenceDate : ref.occurrenceDate!;
    const current = ref.kind === "occurrence" ? ref.occurrenceDate : ref.date;
    await upsertOccurrence(seriesId, occurrenceDate, { detached: true, ...timing }, addDaysISO(current, shiftDays));
    return;
  }
  const { supabase } = await client();
  const { data } = await supabase.from("tasks").select("end_date").eq("id", ref.id).maybeSingle();
  const { error } = await supabase
    .from("tasks")
    .update({ day_id: await ensureDay(addDaysISO(ref.date, shiftDays)), end_date: data?.end_date ? addDaysISO(data.end_date, shiftDays) : null, ...timing })
    .eq("id", ref.id);
  if (error) throw new Error(error.message);
}

export { DEFAULT_CATEGORY };
