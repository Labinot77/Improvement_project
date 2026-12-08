/*
 * Recurring tasks: which dates a series falls on.
 *
 * Kept identical to the database functions task_series_rule_match / task_series_occurs
 * (supabase/tasks_unified.sql), which work out reminders; a test compares the two.
 * Dates are calendar dates ("YYYY-MM-DD") in the user's own time zone, so there are no
 * time-zone or daylight-saving effects here: those only matter for reminder instants, which the
 * database calculates in the user's zone.
 *
 * Rules
 * - daily:   every `interval` days from the start (optionally only on some weekdays)
 * - weekly:  on the chosen weekdays (default: the start's weekday), every `interval` weeks,
 *            counting weeks Monday to Sunday from the start's week
 * - monthly: on the chosen days of the month (default: the start's day), every `interval`
 *            months; 29–31 fall on the last day of shorter months
 * - until (inclusive) and count (number of occurrences) end the series
 */

export type Freq = "daily" | "weekly" | "monthly";

export interface Recurrence {
  freq: Freq;
  interval: number;
  /** 0 = Monday … 6 = Sunday */
  weekdays: number[];
  /** 1–31 */
  monthDays: number[];
  startDate: string;
  until: string | null;
  count: number | null;
}

const DAY = 86_400_000;
const parse = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const fmt = (t: number) => new Date(t).toISOString().slice(0, 10);
const days = (a: string, b: string) => Math.round((parse(b) - parse(a)) / DAY);
/** 0 = Monday … 6 = Sunday */
export const weekdayOf = (d: string) => (new Date(parse(d)).getUTCDay() + 6) % 7;
const mondayOf = (d: string) => fmt(parse(d) - weekdayOf(d) * DAY);
const lastDayOfMonth = (d: string) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 0)).getUTCDate();
export const addDaysISO = (d: string, n: number) => fmt(parse(d) + n * DAY);

/** Does the rule match d (ignoring until / count)? */
export function ruleMatches(r: Recurrence, d: string): boolean {
  if (d < r.startDate) return false;
  const wd = weekdayOf(d);
  if (r.freq === "daily") return days(r.startDate, d) % r.interval === 0 && (r.weekdays.length === 0 || r.weekdays.includes(wd));
  if (r.freq === "weekly") {
    const on = r.weekdays.length ? r.weekdays : [weekdayOf(r.startDate)];
    return on.includes(wd) && (days(mondayOf(r.startDate), mondayOf(d)) / 7) % r.interval === 0;
  }
  const months = (+d.slice(0, 4) * 12 + +d.slice(5, 7)) - (+r.startDate.slice(0, 4) * 12 + +r.startDate.slice(5, 7));
  if (months % r.interval !== 0) return false;
  const last = lastDayOfMonth(d);
  const dom = +d.slice(8, 10);
  const on = r.monthDays.length ? r.monthDays : [+r.startDate.slice(8, 10)];
  return on.some((m) => Math.min(m, last) === dom);
}

/**
 * Occurrence dates between from and to (inclusive), oldest first. Counting (for `count`) starts
 * at the series' start, so this walks from there when a count is set (at most 1000 occurrences).
 */
export function occurrencesBetween(r: Recurrence, from: string, to: string): string[] {
  const end = r.until && r.until < to ? r.until : to;
  if (end < r.startDate || end < from) return [];
  const out: string[] = [];
  let seen = 0;
  const begin = r.count == null && from > r.startDate ? from : r.startDate;
  for (let d = begin; d <= end; d = addDaysISO(d, 1)) {
    if (!ruleMatches(r, d)) continue;
    seen++;
    if (r.count != null && seen > r.count) break;
    if (d >= from) out.push(d);
  }
  return out;
}

export function occursOn(r: Recurrence, d: string): boolean {
  return occurrencesBetween(r, d, d).length === 1;
}

/** The next occurrence on or after `from` (within ~2 years), or null */
export function nextOccurrence(r: Recurrence, from: string): string | null {
  return occurrencesBetween(r, from, addDaysISO(from, 800))[0] ?? null;
}

const WEEKDAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;

/** "Every day", "Every weekday", "Every 2 weeks on Mon, Wed", "Monthly on the 1st and 15th" */
export function describeRecurrence(r: Recurrence): string {
  const n = r.interval;
  let text: string;
  if (r.freq === "daily") {
    text = n === 1 ? "Every day" : `Every ${n} days`;
    if (r.weekdays.length) text += ` (${r.weekdays.map((w) => WEEKDAY_SHORT[w]).join(", ")})`;
  } else if (r.freq === "weekly") {
    const on = (r.weekdays.length ? r.weekdays : [weekdayOf(r.startDate)]).slice().sort();
    const list = on.join() === "0,1,2,3,4" ? "weekdays" : on.join() === "5,6" ? "weekends" : on.length === 7 ? "every day" : on.map((w) => WEEKDAY_SHORT[w]).join(", ");
    text = n === 1 ? (list === "weekdays" ? "Every weekday" : list === "every day" ? "Every day" : `Every ${list === "weekends" ? "weekend" : list}`) : `Every ${n} weeks on ${list}`;
  } else {
    const on = (r.monthDays.length ? r.monthDays : [+r.startDate.slice(8, 10)]).slice().sort((a, b) => a - b);
    const list = on.map(ordinal).join(", ").replace(/, ([^,]*)$/, " and $1");
    text = `${n === 1 ? "Monthly" : `Every ${n} months`} on the ${list}`;
  }
  if (r.until) text += `, until ${r.until}`;
  else if (r.count) text += `, ${r.count} times`;
  return text;
}
