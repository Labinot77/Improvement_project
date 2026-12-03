import { addDays, endOfMonth, endOfWeek, format, startOfMonth, startOfWeek } from "date-fns";
import { ACTIVITY_META } from "@/constants/fitness";
import { formatDuration } from "@/app/sleep/data/main";
import type { CalendarData, CalendarEvent, CalendarItem, CalendarKind } from "@/types/calendar";

/*
 * Pure date + presentation helpers for the calendar (used on server and client).
 * Dates are local "YYYY-MM-DD" strings throughout; a string is turned into a Date
 * at local noon so no time zone / DST shift can move it to another day.
 */

export const toDate = (d: string) => new Date(`${d}T12:00:00`);
export const iso = (d: Date) => format(d, "yyyy-MM-dd");
export const shift = (d: string, days: number) => iso(addDays(toDate(d), days));
/** 0 = Monday … 6 = Sunday (matches routine_items.weekday) */
export const weekdayOf = (d: string) => (toDate(d).getDay() + 6) % 7;

export function datesBetween(from: string, to: string) {
  const out: string[] = [];
  for (let d = from; d <= to; d = shift(d, 1)) out.push(d);
  return out;
}

/** Monday-first weeks covering the month (5 or 6 rows) */
export function monthGrid(date: string) {
  const first = startOfWeek(startOfMonth(toDate(date)), { weekStartsOn: 1 });
  const last = endOfWeek(endOfMonth(toDate(date)), { weekStartsOn: 1 });
  return datesBetween(iso(first), iso(last));
}

export function weekOf(date: string) {
  const first = iso(startOfWeek(toDate(date), { weekStartsOn: 1 }));
  return datesBetween(first, shift(first, 6));
}

/** Data range loaded for a date: its whole month grid plus its week (so every view of that date is covered) */
export function rangeFor(date: string) {
  const grid = monthGrid(date);
  const week = weekOf(date);
  return { from: week[0] < grid[0] ? week[0] : grid[0], to: week[6] > grid[grid.length - 1] ? week[6] : grid[grid.length - 1] };
}

/* ------------------------------ Recurrence ------------------------------ */

/** Does this event happen on `date`? (one row can cover many days; nothing is copied) */
export function occursOn(e: CalendarEvent, date: string) {
  if (date < e.date) return false;
  if (e.exceptions.includes(date)) return false;
  if (e.recurrence === "none") return date <= (e.endDate ?? e.date);
  if (e.recurrenceUntil && date > e.recurrenceUntil) return false;
  if (e.recurrence === "daily") return true;
  if (e.recurrence === "weekly") return weekdayOf(date) === weekdayOf(e.date);
  return toDate(date).getDate() === toDate(e.date).getDate(); // monthly: same day of month
}

/* ------------------------------ Items per day ------------------------------ */

const KIND_ORDER: CalendarKind[] = ["event", "task", "activity", "sleep", "journal", "lesson"];
const hhmm = (t: string | null | undefined) => (t ? t.slice(0, 5) : undefined);
const firstLine = (s: string) => s.split("\n").find((l) => l.trim())?.trim() ?? "";

/** Every record in `data`, as items grouped by date (only dates inside the loaded range) */
export function itemsByDate(data: CalendarData): Map<string, CalendarItem[]> {
  const map = new Map<string, CalendarItem[]>();
  const days = datesBetween(data.from, data.to);
  for (const d of days) map.set(d, []);
  const push = (item: CalendarItem) => map.get(item.date)?.push(item);

  for (const t of data.tasks)
    push({
      key: `task:${t.id}`,
      kind: "task",
      id: t.id,
      date: t.date,
      title: t.title,
      start: hhmm(t.dueTime),
      done: t.completed,
      priority: t.priority ?? null,
      meta: t.category,
      movable: true,
    });

  // Weekly non-negotiables repeat on their weekday (shown as habits under To-do)
  for (const d of days) {
    const wd = weekdayOf(d);
    for (const r of data.routine.items)
      if (r.weekday === wd)
        push({ key: `habit:${r.id}:${d}`, kind: "task", id: r.id, date: d, title: r.title, done: (data.routine.checks[r.id] ?? []).includes(d), habit: true, repeats: true });
  }

  for (const a of data.activities)
    push({
      key: `activity:${a.id}`,
      kind: "activity",
      id: a.id,
      date: a.date,
      title: a.workoutName ?? a.type,
      meta: [`${a.durationMins}m`, a.distanceKm ? `${a.distanceKm} km` : null, `${ACTIVITY_META[a.type]?.icon ?? ""}`].filter(Boolean).join(" · "),
      movable: true,
    });

  // A night is stored under the morning you woke up: it shows once, on that date
  for (const s of data.sleep)
    push({ key: `sleep:${s.id}`, kind: "sleep", id: s.id, date: s.date, title: `Slept ${formatDuration(s.durationHours)}`, meta: `${s.bedtime}–${s.wakeTime}` });

  for (const j of data.journal)
    push({ key: `journal:${j.id}`, kind: "journal", id: j.id, date: j.date, title: firstLine(j.content).slice(0, 80) || j.prompt || "Journal entry", meta: j.mood });

  for (const l of data.lessons) push({ key: `lesson:${l.id}`, kind: "lesson", id: l.id, date: l.date, title: l.title, meta: l.category });

  for (const e of data.events)
    for (const d of days)
      if (occursOn(e, d))
        push({
          key: `event:${e.id}:${d}`,
          kind: "event",
          id: e.id,
          date: d,
          title: e.title,
          start: e.allDay ? undefined : hhmm(e.startTime),
          end: e.allDay ? undefined : hhmm(e.endTime),
          repeats: e.recurrence !== "none",
          movable: true,
        });

  // Timed first (by time), then by category, habits after one-off tasks
  for (const list of map.values())
    list.sort((a, b) => {
      if (a.start && b.start) return a.start.localeCompare(b.start);
      if (a.start) return -1;
      if (b.start) return 1;
      return KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || Number(!!a.habit) - Number(!!b.habit) || Number(!!a.done) - Number(!!b.done);
    });
  return map;
}

export const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
export const fromMinutes = (mins: number) => {
  const m = Math.max(0, Math.min(24 * 60 - 1, Math.round(mins)));
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

/** "Thursday, December 3" */
export const longDate = (d: string) => toDate(d).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
