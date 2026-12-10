import { addDays, endOfMonth, endOfWeek, format, startOfMonth, startOfWeek } from "date-fns";
import { ACTIVITY_META } from "@/constants/fitness";
import { formatDuration } from "@/app/sleep/data/main";
import type { CalendarData, CalendarItem, CalendarKind, Occasion } from "@/types/calendar";

/*
 * Pure date + presentation helpers for the calendar (used on server and client).
 * Dates are local "YYYY-MM-DD" strings throughout; a string is turned into a Date
 * at local noon so no time zone / DST shift can move it to another day.
 */

export const toDate = (d: string) => new Date(`${d}T12:00:00`);

/** A calendar with nothing in it yet: drawn while the real data streams in, or when loading failed */
export const emptyCalendar = (from: string, to: string, error: string | null = null): CalendarData => ({
  from,
  to,
  tasks: [],
  activities: [],
  sleep: [],
  journal: [],
  lessons: [],
  occasions: [],
  trading: null,
  error,
});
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

/* -------------------------------- Occasions -------------------------------- */

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/** The date an occasion falls on in `year` (null if a one-off from another year). Feb 29 -> Feb 28 in non-leap years. */
export function occasionDate(o: Occasion, year: number): string | null {
  if (!o.yearly && o.year !== year) return null;
  const day = o.month === 2 && o.day === 29 && !isLeap(year) ? 28 : o.day;
  return `${year}-${String(o.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** "Turns 30" / "10 years" when the year is known; nothing otherwise */
export function occasionNote(o: Occasion, year: number) {
  if (!o.year || !o.yearly || year <= o.year) return undefined;
  const n = year - o.year;
  return o.kind === "birthday" ? `Turns ${n}` : `${n} year${n > 1 ? "s" : ""}`;
}

/** Next date (on/after `from`) the occasion happens, or null for a past one-off */
export function nextOccurrence(o: Occasion, from: string) {
  const y = toDate(from).getFullYear();
  for (const year of [y, y + 1]) {
    const d = occasionDate(o, year);
    if (d && d >= from) return d;
  }
  return null;
}

/* ------------------------------ Items per day ------------------------------ */

const KIND_ORDER: CalendarKind[] = ["occasion", "habit", "task", "trade", "activity", "sleep", "journal", "lesson"];
const hhmm = (t: string | null | undefined) => (t ? t.slice(0, 5) : undefined);
const firstLine = (s: string) => s.split("\n").find((l) => l.trim())?.trim() ?? "";

/** Every record in `data`, as items grouped by date (only dates inside the loaded range) */
export function itemsByDate(data: CalendarData): Map<string, CalendarItem[]> {
  const map = new Map<string, CalendarItem[]>();
  const days = datesBetween(data.from, data.to);
  for (const d of days) map.set(d, []);
  const push = (item: CalendarItem) => map.get(item.date)?.push(item);

  // Tasks: on their date, or on every day of a multi-day span (one task, shown on each day).
  // Non-negotiables are tasks too; they keep their own colour and filter ("habit").
  for (const t of data.tasks) {
    const last = t.endDate && t.endDate > t.date ? t.endDate : t.date;
    const timed = t.allDay === false && !!t.startTime;
    // A start time alone shows as a 30-minute block
    const endTime = t.endTime ?? (t.startTime ? fromMinutes(toMinutes(t.startTime) + 30) : null);
    for (const d of last === t.date ? [t.date] : datesBetween(t.date, last)) {
      const span = last === t.date ? undefined : d === t.date ? "start" : d === last ? "end" : "middle";
      push({
        key: `task:${t.id}:${d}`,
        kind: t.nonNegotiable ? "habit" : "task",
        id: t.id,
        date: d,
        title: t.title,
        // A timed multi-day task starts on its first day and ends on its last
        start: timed && (!span || span === "start") ? hhmm(t.startTime) : timed && span === "end" ? "00:00" : undefined,
        end: timed && (!span || span === "end") ? hhmm(endTime) : timed && span === "start" ? "23:59" : undefined,
        span,
        done: t.completed,
        priority: t.priority ?? null,
        meta: t.category,
        movable: true,
        repeats: !!t.seriesId,
        habit: !!t.nonNegotiable,
      });
    }
  }

  // Trades (active workspace only): one summary per day, e.g. "3 trades · +2.5R"
  if (data.trading) {
    const byDay = new Map<string, { n: number; r: number; wins: number }>();
    for (const t of data.trading.trades) {
      const x = byDay.get(t.date) ?? { n: 0, r: 0, wins: 0 };
      x.n++;
      x.r += t.resultR;
      if (t.outcome === "win") x.wins++;
      byDay.set(t.date, x);
    }
    for (const [d, x] of byDay)
      push({
        key: `trade:${d}`,
        kind: "trade",
        id: d,
        date: d,
        title: `${x.n} trade${x.n === 1 ? "" : "s"} · ${x.r > 0 ? "+" : ""}${Math.round(x.r * 100) / 100}R`,
        meta: data.trading.workspace.name,
        netR: x.r,
      });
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

  // Birthdays & occasions: one row, shown on its date in every year of the range
  const years = [...new Set(days.map((d) => toDate(d).getFullYear()))];
  for (const o of data.occasions)
    for (const y of years) {
      const d = occasionDate(o, y);
      if (d && d >= data.from && d <= data.to)
        push({ key: `occasion:${o.id}:${y}`, kind: "occasion", id: o.id, date: d, title: o.title, occasion: o.kind, meta: occasionNote(o, y), repeats: o.yearly });
    }

  // Timed first (by time), then by category, habits after one-off tasks
  for (const list of map.values())
    list.sort((a, b) => {
      if (a.kind === "occasion" || b.kind === "occasion") return Number(b.kind === "occasion") - Number(a.kind === "occasion");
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

/** Non-negotiables on a day: how many are ticked */
export function habitProgress(items: CalendarItem[] | undefined) {
  const habits = (items ?? []).filter((i) => i.kind === "habit");
  return { done: habits.filter((h) => h.done).length, total: habits.length };
}
