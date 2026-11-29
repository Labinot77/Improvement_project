import { subDays } from "date-fns";
import { formatDate } from "@/lib/mics/date";
import { DEFAULT_WAKE, RECENT_NIGHTS, TARGET_BEDTIME, TARGET_HOURS, WINDOW_START_HOUR } from "@/constants/sleep/main";
import type { SleepEntry } from "@/types/sleep";

// Hours between bedtime and wake time (crosses midnight)
export function calcDuration(bedtime: string, wakeTime: string): number {
  const [bh, bm] = bedtime.split(":").map(Number);
  const [wh, wm] = wakeTime.split(":").map(Number);
  let mins = wh * 60 + wm - (bh * 60 + bm);
  if (mins <= 0) mins += 24 * 60;
  return Math.round((mins / 60) * 10) / 10;
}

// 7.5 -> "7h 30m"
export function formatDuration(hours: number): string {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

// "23:30" -> hours after the chart start (18:00 -> 0)
export function clockOffset(time: string) {
  const [h, m] = time.split(":").map(Number);
  return (h + m / 60 - WINDOW_START_HOUR + 24) % 24;
}

// Hours after chart start -> "23:30"
export function offsetToClock(offset: number) {
  const total = Math.round(((offset + WINDOW_START_HOUR) % 24) * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);

// Round "HH:MM" to the nearest 5 minutes (nicer prefilled times)
function round5(time: string) {
  const [h, m] = time.split(":").map(Number);
  const total = (Math.round((h * 60 + m) / 5) * 5) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

// Headline numbers for the page
export function sleepStats(entries: SleepEntry[], now = new Date()) {
  const weekFrom = formatDate(subDays(now, 6));
  const week = entries.filter((e) => e.date >= weekFrom);
  const recent = entries.slice(0, RECENT_NIGHTS);

  const bedOffsets = recent.map((e) => clockOffset(e.bedtime));
  const wakeOffsets = recent.map((e) => {
    const w = clockOffset(e.wakeTime);
    return w <= clockOffset(e.bedtime) ? w + 24 : w;
  });

  return {
    weekAvg: Math.round(avg(week.map((e) => e.durationHours)) * 10) / 10,
    nightsThisWeek: week.length,
    avgBedtime: recent.length ? round5(offsetToClock(avg(bedOffsets))) : null,
    avgWake: recent.length ? round5(offsetToClock(avg(wakeOffsets))) : null,
    onTarget: recent.filter((e) => e.durationHours >= TARGET_HOURS).length,
    recentCount: recent.length,
  };
}

// Times to prefill a new night with: your usual rhythm, or the defaults
export function usualTimes(entries: SleepEntry[]) {
  const s = sleepStats(entries);
  return { bedtime: s.avgBedtime ?? TARGET_BEDTIME, wakeTime: s.avgWake ?? DEFAULT_WAKE };
}

// The last `days` nights, newest first, including ones that weren't logged.
// A night is stored under the date you woke up, so today = last night.
export function recentNights(entries: SleepEntry[], days = 14, now = new Date()) {
  const byDate = new Map(entries.map((e) => [e.date, e]));
  return Array.from({ length: days }, (_, i) => {
    const date = formatDate(subDays(now, i));
    return { date, entry: byDate.get(date) ?? null };
  });
}

// "Last night", "Night before", or "Wed 25 Nov"
export function nightLabel(date: string, now = new Date()) {
  if (date === formatDate(now)) return "Last night";
  if (date === formatDate(subDays(now, 1))) return "Night before";
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}
