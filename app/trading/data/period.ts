import { addDays, addMonths, addWeeks, endOfMonth, format, isValid, parseISO, startOfISOWeek } from "date-fns";

/** The stretch of time the page shows. Kept in the URL so it survives a reload. */
export type Period =
  | { kind: "day"; day: string } // YYYY-MM-DD
  | { kind: "week"; week: string } // Monday, YYYY-MM-DD
  | { kind: "month"; month: string } // YYYY-MM
  | { kind: "year"; year: number }
  | { kind: "range"; from: string; to: string }
  | { kind: "all" };

export type PeriodKind = Period["kind"];
export type PeriodParams = { day?: string; week?: string; month?: string; year?: string; from?: string; to?: string; all?: string };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const okDay = (s: string | undefined): s is string => !!s && DAY.test(s) && isValid(parseISO(s));
const fmt = (d: Date) => format(d, "yyyy-MM-dd");
export const mondayOf = (day: string) => fmt(startOfISOWeek(parseISO(day)));

/** Read the period from the URL; anything unreadable falls back to this month */
export function parsePeriod(sp: PeriodParams, today: string): Period {
  if (sp.all) return { kind: "all" };
  if (okDay(sp.day)) return { kind: "day", day: sp.day };
  if (okDay(sp.week)) return { kind: "week", week: mondayOf(sp.week) };
  if (okDay(sp.from) && okDay(sp.to)) return sp.from <= sp.to ? { kind: "range", from: sp.from, to: sp.to } : { kind: "range", from: sp.to, to: sp.from };
  const year = Number(sp.year);
  if (Number.isInteger(year) && year >= 1990 && year <= 2200) return { kind: "year", year };
  return { kind: "month", month: sp.month && MONTH.test(sp.month) ? sp.month : today.slice(0, 7) };
}

export function periodQuery(p: Period) {
  switch (p.kind) {
    case "day":
      return `?day=${p.day}`;
    case "week":
      return `?week=${p.week}`;
    case "month":
      return `?month=${p.month}`;
    case "year":
      return `?year=${p.year}`;
    case "range":
      return `?from=${p.from}&to=${p.to}`;
    case "all":
      return "?all=1";
  }
}

/** First and last day (inclusive); null = open */
export function periodDates(p: Period): { from: string | null; to: string | null } {
  switch (p.kind) {
    case "day":
      return { from: p.day, to: p.day };
    case "week":
      return { from: p.week, to: fmt(addDays(parseISO(p.week), 6)) };
    case "month":
      return { from: `${p.month}-01`, to: fmt(endOfMonth(parseISO(`${p.month}-01`))) };
    case "year":
      return { from: `${p.year}-01-01`, to: `${p.year}-12-31` };
    case "range":
      return { from: p.from, to: p.to };
    case "all":
      return { from: null, to: null };
  }
}

export function periodLabel(p: Period, today?: string) {
  switch (p.kind) {
    case "day":
      return p.day === today ? `Today, ${format(parseISO(p.day), "d MMM")}` : format(parseISO(p.day), "EEE d MMM yyyy");
    case "week": {
      const end = addDays(parseISO(p.week), 6);
      const start = parseISO(p.week);
      return `${format(start, start.getMonth() === end.getMonth() ? "d" : "d MMM")}–${format(end, "d MMM yyyy")}`;
    }
    case "month":
      return format(parseISO(`${p.month}-01`), "MMMM yyyy");
    case "year":
      return String(p.year);
    case "range":
      return `${format(parseISO(p.from), "d MMM yyyy")} – ${format(parseISO(p.to), "d MMM yyyy")}`;
    case "all":
      return "All time";
  }
}

/** Previous / next period of the same size (a custom range moves by its own length) */
export function stepPeriod(p: Period, dir: -1 | 1): Period {
  switch (p.kind) {
    case "day":
      return { kind: "day", day: fmt(addDays(parseISO(p.day), dir)) };
    case "week":
      return { kind: "week", week: fmt(addWeeks(parseISO(p.week), dir)) };
    case "month":
      return { kind: "month", month: format(addMonths(parseISO(`${p.month}-01`), dir), "yyyy-MM") };
    case "year":
      return { kind: "year", year: p.year + dir };
    case "range": {
      const len = Math.round((parseISO(p.to).getTime() - parseISO(p.from).getTime()) / 86400000) + 1;
      return { kind: "range", from: fmt(addDays(parseISO(p.from), dir * len)), to: fmt(addDays(parseISO(p.to), dir * len)) };
    }
    case "all":
      return p;
  }
}

/** Switch to another kind of period around the same moment (e.g. month → the week containing its focus day) */
export function switchKind(p: Period, kind: PeriodKind, today: string): Period {
  const { from, to } = periodDates(p);
  // Focus: today if it's inside the current period, else its last day (or first, for open ranges)
  const focus = from && to ? (today >= from && today <= to ? today : to < today ? to : from) : today;
  switch (kind) {
    case "day":
      return { kind: "day", day: focus };
    case "week":
      return { kind: "week", week: mondayOf(focus) };
    case "month":
      return { kind: "month", month: focus.slice(0, 7) };
    case "year":
      return { kind: "year", year: Number(focus.slice(0, 4)) };
    case "range":
      return { kind: "range", from: from ?? `${focus.slice(0, 7)}-01`, to: to ?? today };
    case "all":
      return { kind: "all" };
  }
}

/** Is today inside the period? (hides the "back to today" button) */
export function containsDay(p: Period, day: string) {
  const { from, to } = periodDates(p);
  return (from == null || day >= from) && (to == null || day <= to);
}
