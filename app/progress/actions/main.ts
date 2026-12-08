"use server";

import { revalidatePath } from "next/cache";
import { CATEGORIES, DEFAULT_CATEGORY } from "@/constants/progress/template";
import * as store from "@/app/progress/store/main";
import type { RuleFields, TaskFields } from "@/app/progress/store/main";
import type { DeleteScope, TaskReminder } from "@/types/Progress/progress";
import type { Freq } from "@/lib/recurrence";

// Re-render To-do, the dashboard (today's tasks) and the calendar
function refresh() {
  revalidatePath("/progress");
  revalidatePath("/main");
  revalidatePath("/calendar");
}

type Result = { error?: string };

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const cleanTime = (t: unknown) => (typeof t === "string" && TIME.test(t) ? t : null);
const isDate = (d: unknown): d is string => typeof d === "string" && DATE.test(d) && !Number.isNaN(Date.parse(d));

/** What the task form sends */
export type TaskInput = {
  date: string;
  title: string;
  description?: string;
  category?: string;
  priority?: number | null;
  allDay?: boolean;
  startTime?: string | null;
  endTime?: string | null;
  endDate?: string | null;
  nonNegotiable?: boolean;
  reminder?: TaskReminder | null;
  /** null = does not repeat */
  recurrence?: (RuleFields & { startDate?: string }) | null;
};

/**
 * The rules, applied on every save:
 * - no start time -> all-day (times cleared); an end time is optional, but after the start
 * - an end date only counts when it's after the start date (one-off tasks only)
 * - "minutes before" reminders need a start time; time-of-day reminders work for any task
 * - recurrence: sensible intervals, weekdays 0–6, days of month 1–31, an end after the start
 */
function clean(input: TaskInput): { fields: TaskFields; rule: RuleFields | null; startDate: string } {
  if (!isDate(input.date)) throw new Error("Pick a date.");
  const title = (input.title ?? "").trim().slice(0, 200);
  if (!title) throw new Error("Give the task a name.");
  const start = input.allDay === true ? null : cleanTime(input.startTime);
  const end = start ? cleanTime(input.endTime) : null;
  const endDate = input.endDate && isDate(input.endDate) && input.endDate > input.date ? input.endDate : null;
  if (input.endDate && isDate(input.endDate) && input.endDate < input.date) throw new Error("The end date can't be before the start date.");
  if (start && end && !endDate && end <= start) throw new Error("The end time must be after the start time.");

  let reminder: TaskReminder | null = null;
  const r = input.reminder;
  if (r && "offset" in r) {
    if (!Number.isInteger(r.offset) || r.offset < 0 || r.offset > 10080) throw new Error("Choose a reminder.");
    if (!start) throw new Error("A reminder before the start needs a start time. Pick a time of day instead.");
    reminder = { offset: r.offset };
  } else if (r && "time" in r) {
    const time = cleanTime(r.time);
    if (!time || !Number.isInteger(r.daysBefore) || r.daysBefore < 0 || r.daysBefore > 365) throw new Error("Choose when to be reminded.");
    reminder = { time, daysBefore: r.daysBefore };
  }

  const category = (CATEGORIES as readonly string[]).includes(input.category ?? "") ? (input.category as string) : DEFAULT_CATEGORY;
  const priority = input.priority === 1 || input.priority === 2 || input.priority === 3 ? input.priority : null;

  let rule: RuleFields | null = null;
  const startDate = input.recurrence?.startDate && isDate(input.recurrence.startDate) ? input.recurrence.startDate : input.date;
  if (input.recurrence) {
    const x = input.recurrence;
    if (!(["daily", "weekly", "monthly"] as Freq[]).includes(x.freq)) throw new Error("Choose how it repeats.");
    const interval = Number(x.interval);
    if (!Number.isInteger(interval) || interval < 1 || interval > 365) throw new Error("Repeat every 1 to 365.");
    const weekdays = [...new Set((x.weekdays ?? []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b);
    const monthDays = [...new Set((x.monthDays ?? []).filter((d) => Number.isInteger(d) && d >= 1 && d <= 31))].sort((a, b) => a - b);
    if (x.freq === "weekly" && !weekdays.length) throw new Error("Pick at least one day of the week.");
    const until = x.until && isDate(x.until) ? x.until : null;
    if (until && until < startDate) throw new Error("The repeat can't end before it starts.");
    const count = x.count == null ? null : Number(x.count);
    if (count != null && (!Number.isInteger(count) || count < 1 || count > 1000)) throw new Error("Repeat 1 to 1000 times.");
    rule = { freq: x.freq, interval, weekdays: x.freq === "monthly" ? [] : weekdays, monthDays: x.freq === "monthly" ? monthDays : [], until, count: until ? null : count };
  }

  return {
    fields: {
      date: input.date,
      title,
      description: (input.description ?? "").trim().slice(0, 5000),
      category,
      priority,
      allDay: !start,
      startTime: start,
      endTime: end,
      endDate: rule ? null : endDate,
      nonNegotiable: !!input.nonNegotiable,
      reminder,
    },
    rule,
    startDate,
  };
}

async function run(fn: () => Promise<unknown>, fallback: string): Promise<Result> {
  try {
    await fn();
    refresh();
    return {};
  } catch (err) {
    return { error: err instanceof Error ? err.message : fallback };
  }
}

const check = (fn: () => ReturnType<typeof clean>): { ok: ReturnType<typeof clean> } | { error: string } => {
  try {
    return { ok: fn() };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Check the task." };
  }
};

/** Create a task (recurring when input.recurrence is set) */
export async function createTask(input: TaskInput): Promise<Result> {
  const c = check(() => clean(input));
  if ("error" in c) return c;
  const { fields, rule } = c.ok;
  return run(() => store.insertTask(rule ? { ...fields, date: c.ok.startDate } : fields, rule), "Couldn't save the task.");
}

/**
 * Edit a task.
 * - one-off: in place (adding a repeat makes it recurring from its date)
 * - scope "occurrence": only this occurrence of a recurring task
 * - scope "series": the whole recurring task (recurrence null = stop repeating after this one)
 */
export async function editTask(id: string, input: TaskInput, scope: "task" | "occurrence" | "series" = "task"): Promise<Result> {
  if (typeof id !== "string" || id.length > 80) return { error: "Unknown task." };
  const c = check(() => clean(scope === "occurrence" ? { ...input, recurrence: null } : input));
  if ("error" in c) return c;
  const { fields, rule, startDate } = c.ok;
  if (scope === "occurrence") return run(() => store.updateOccurrence(id, fields), "Couldn't save this occurrence.");
  if (scope === "series") return run(() => store.updateSeries(id, { ...fields, startDate }, rule, fields.date), "Couldn't save the recurring task.");
  return run(() => store.updateTask(id, fields, rule), "Couldn't save the task.");
}

/** Done / not done (one occurrence at a time for recurring tasks) */
export async function setTaskCompleted(id: string, completed: boolean): Promise<Result> {
  if (typeof id !== "string" || id.length > 80) return { error: "Unknown task." };
  return run(() => store.setCompleted(id, !!completed), "Couldn't update the task.");
}

/** Delete a task; for recurring ones only this occurrence, this and later ones, or the whole series */
export async function removeTask(id: string, scope: DeleteScope = "occurrence"): Promise<Result> {
  if (typeof id !== "string" || id.length > 80) return { error: "Unknown task." };
  if (!["occurrence", "following", "series"].includes(scope)) return { error: "Choose what to delete." };
  return run(() => store.deleteTask(id, scope), "Couldn't delete the task.");
}
