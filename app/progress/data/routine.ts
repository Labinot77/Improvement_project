import { addDays, startOfWeek } from "date-fns";
import { formatDate } from "@/lib/mics/date";

export const ROUTINE_COLOR = "var(--primary)"; // brand accent
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const WEEKS_BACK = 8; // how far back the week arrows go (checks are loaded for 70 days)

export const DAY_PRESETS = [
  { label: "Every day", days: [0, 1, 2, 3, 4, 5, 6] },
  { label: "Weekdays", days: [0, 1, 2, 3, 4] },
  { label: "Weekends", days: [5, 6] },
] as const;

// Monday = 0 … Sunday = 6
export function weekdayOf(date: Date) {
  return (date.getDay() + 6) % 7;
}

// The seven dates of the week `offset` weeks from this one
export function weekDates(offset: number, now = new Date()) {
  const monday = addDays(startOfWeek(now, { weekStartsOn: 1 }), offset * 7);
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(monday, i);
    return { weekday: i, date: formatDate(d), day: d.getDate(), month: d.toLocaleDateString("en-GB", { month: "short" }) };
  });
}

// "30 Nov – 6 Dec"
export function weekRangeLabel(days: ReturnType<typeof weekDates>) {
  const a = days[0];
  const b = days[6];
  return a.month === b.month ? `${a.day} – ${b.day} ${b.month}` : `${a.day} ${a.month} – ${b.day} ${b.month}`;
}
