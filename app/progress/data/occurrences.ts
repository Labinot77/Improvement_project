import { DEFAULT_CATEGORY } from "@/constants/progress/template";
import { describeRecurrence, nextOccurrence, occurrencesBetween, type Recurrence } from "@/lib/recurrence";
import type { TaskReminder, TaskSeries, TodoTask } from "@/types/Progress/progress";

/*
 * Turning rows into the tasks you see for a date range (pure, no database).
 *
 * - One-off tasks are their rows.
 * - A recurring task (series) appears on each date its rule gives. Its per-occurrence row, if
 *   any, says whether that occurrence is done, edited on its own (detached: shown with its own
 *   fields, on its own date) or deleted (cancelled: not shown).
 * - A completed occurrence stays visible even if the rule was changed later and no longer gives
 *   that date, so history isn't lost.
 */

export type TaskRow = {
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
  non_negotiable: boolean | null;
  series_id: string | null;
  occurrence_date: string | null;
  detached: boolean | null;
  cancelled: boolean | null;
  reminder_offset: number | null;
  reminder_days_before: number | null;
  reminder_time: string | null;
};

export type SeriesRow = {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: number | null;
  non_negotiable: boolean;
  all_day: boolean;
  start_time: string | null;
  end_time: string | null;
  freq: Recurrence["freq"];
  interval: number;
  weekdays: number[];
  month_days: number[];
  start_date: string;
  until: string | null;
  count: number | null;
  reminder_offset: number | null;
  reminder_days_before: number;
  reminder_time: string | null;
  position: number;
  created_at: string;
};

/** A task row together with its date (from its day row) */
export type DatedRow = { date: string; row: TaskRow };

export const TASK_COLUMNS =
  "id, title, description, category, completed, created_at, priority, all_day, start_time, end_time, end_date, non_negotiable, series_id, occurrence_date, detached, cancelled, reminder_offset, reminder_days_before, reminder_time";
export const SERIES_COLUMNS =
  "id, title, description, category, priority, non_negotiable, all_day, start_time, end_time, freq, interval, weekdays, month_days, start_date, until, count, reminder_offset, reminder_days_before, reminder_time, position, created_at";

const hhmm = (t: string | null | undefined) => (t ? t.slice(0, 5) : null);

export function reminderOf(r: { reminder_offset: number | null; reminder_days_before: number | null; reminder_time: string | null }): TaskReminder | null {
  if (r.reminder_offset != null) return { offset: r.reminder_offset };
  if (r.reminder_time) return { time: hhmm(r.reminder_time)!, daysBefore: r.reminder_days_before ?? 0 };
  return null;
}

/** Scheduling fields (older rows without times are all-day; a start time alone is fine) */
export function scheduleOf(r: { priority?: number | null; all_day: boolean | null; start_time: string | null; end_time: string | null; end_date?: string | null }) {
  const timed = r.all_day === false && !!r.start_time;
  return {
    priority: r.priority ?? null,
    allDay: !timed,
    startTime: timed ? hhmm(r.start_time) : null,
    endTime: timed ? hhmm(r.end_time) : null,
    endDate: r.end_date ?? null,
  };
}

export function recurrenceOf(s: SeriesRow): Recurrence {
  return {
    freq: s.freq,
    interval: s.interval,
    weekdays: [...(s.weekdays ?? [])].sort((a, b) => a - b),
    monthDays: [...(s.month_days ?? [])].sort((a, b) => a - b),
    startDate: s.start_date,
    until: s.until,
    count: s.count,
  };
}

export function rowToTask(date: string, r: TaskRow, series?: SeriesRow): TodoTask {
  return {
    id: r.id,
    title: r.title,
    description: r.description ?? "",
    category: r.category ?? DEFAULT_CATEGORY,
    completed: !!r.completed,
    date,
    ...scheduleOf(r),
    nonNegotiable: !!r.non_negotiable,
    reminder: reminderOf(r),
    seriesId: r.series_id,
    occurrenceDate: r.occurrence_date,
    recurrence: series ? recurrenceOf(series) : null,
    detached: !!r.detached,
  };
}

/** An occurrence of a series on `date` (with its own row's completion, if it has one) */
export function occurrence(s: SeriesRow, date: string, row?: TaskRow): TodoTask {
  return {
    id: row?.id ?? `s:${s.id}:${date}`,
    title: s.title,
    description: s.description ?? "",
    category: s.category ?? DEFAULT_CATEGORY,
    completed: !!row?.completed,
    date,
    ...scheduleOf({ ...s, end_date: null }),
    nonNegotiable: s.non_negotiable,
    reminder: reminderOf(s),
    seriesId: s.id,
    occurrenceDate: date,
    recurrence: recurrenceOf(s),
    detached: false,
  };
}

/**
 * Every task and occurrence between from and to (inclusive).
 * `rows`: task rows whose date is in the range (plus multi-day ones running into it).
 * `occurrenceRows`: occurrence rows whose occurrence date is in the range (wherever they are now).
 */
export function expandTasks(rows: DatedRow[], series: SeriesRow[], occurrenceRows: TaskRow[], from: string, to: string): TodoTask[] {
  const seriesById = new Map(series.map((s) => [s.id, s]));
  const stateOf = new Map<string, TaskRow>();
  for (const r of [...occurrenceRows, ...rows.map((x) => x.row)]) if (r.series_id && r.occurrence_date) stateOf.set(`${r.series_id}|${r.occurrence_date}`, r);

  const out: TodoTask[] = [];
  const seen = new Set<string>();
  for (const { date, row } of rows) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    if (!row.series_id) out.push(rowToTask(date, row));
    // An occurrence edited on its own is shown as itself, on its own date
    else if (row.detached && !row.cancelled) out.push(rowToTask(date, row, seriesById.get(row.series_id)));
  }

  for (const s of series) {
    const dates = new Set(occurrencesBetween(recurrenceOf(s), from, to));
    // Keep completed occurrences even if the rule no longer gives their date
    for (const r of stateOf.values()) if (r.series_id === s.id && r.completed && !r.detached && !r.cancelled && r.occurrence_date! >= from && r.occurrence_date! <= to) dates.add(r.occurrence_date!);
    for (const date of dates) {
      const row = stateOf.get(`${s.id}|${date}`);
      if (row?.cancelled || row?.detached) continue;
      out.push(occurrence(s, date, row));
    }
  }
  return out.sort(compareTasks);
}

/** Date, then timed before all-day by time, non-negotiables first, then priority, then title */
export function compareTasks(a: TodoTask, b: TodoTask) {
  return (
    a.date.localeCompare(b.date) ||
    Number(!!a.allDay) - Number(!!b.allDay) ||
    (a.startTime ?? "").localeCompare(b.startTime ?? "") ||
    Number(!b.nonNegotiable) - Number(!a.nonNegotiable) ||
    (a.priority ?? 9) - (b.priority ?? 9) ||
    a.title.localeCompare(b.title)
  );
}

export function seriesToView(s: SeriesRow, today: string): TaskSeries {
  const recurrence = recurrenceOf(s);
  return {
    id: s.id,
    title: s.title,
    description: s.description ?? "",
    category: s.category ?? DEFAULT_CATEGORY,
    nonNegotiable: s.non_negotiable,
    ...scheduleOf({ ...s, end_date: null }),
    reminder: reminderOf(s),
    recurrence,
    next: nextOccurrence(recurrence, today),
  };
}

export { describeRecurrence };
