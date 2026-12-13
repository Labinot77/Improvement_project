import { addDays, differenceInCalendarDays, startOfWeek, subDays, subWeeks } from "date-fns";
import { formatDate } from "@/lib/mics/date";
import { WEEKLY_GOAL, muscleColor } from "@/constants/fitness";
import type { Activity, Exercise, LastSets, Measure, WorkoutEntry, WorkoutSet, WorkoutTemplate } from "@/types/fitness";

// Monday of the week containing `d`
const weekStart = (d: Date) => startOfWeek(d, { weekStartsOn: 1 });

// Noon Date for a key (avoids DST edges)
export const toDate = (key: string) => new Date(`${key}T12:00:00`);

// "Nov 21"
export const short = (key: string) => toDate(key).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/* --------------------------------- Format -------------------------------- */

// "1h 05m" / "45m"
export function formatMins(m: number) {
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}

// 12345 -> "12.3t", 850 -> "850kg"
export function formatKg(kg: number) {
  return kg >= 1000 ? `${(Math.round(kg / 100) / 10).toFixed(1)}t` : `${Math.round(kg)}kg`;
}

// 45 -> "45s", 90 -> "1:30", 3725 -> "1:02:05"
export function formatSecs(secs: number) {
  if (secs < 60) return `${secs}s`;
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

// 2500 -> "2.5 km", 400 -> "400 m"
export function formatMeters(m: number) {
  return m >= 1000 ? `${Math.round(m / 10) / 100} km` : `${Math.round(m)} m`;
}

/** One set in words: "80×8", "12 reps", "+10kg × 8", "1:30", "2.5 km in 12:00" */
export function formatSet(s: WorkoutSet, measure: Measure) {
  switch (measure) {
    case "weight_reps":
      return s.weightKg ? `${s.weightKg}×${s.reps ?? 0}` : `${s.reps ?? 0} reps`;
    case "reps":
      return s.weightKg ? `+${s.weightKg}kg × ${s.reps ?? 0}` : `${s.reps ?? 0} reps`;
    case "time":
      return `${formatSecs(s.durationSecs ?? 0)}${s.weightKg ? ` +${s.weightKg}kg` : ""}`;
    case "distance_time":
      return [s.distanceM ? formatMeters(s.distanceM) : null, s.durationSecs ? formatSecs(s.durationSecs) : null].filter(Boolean).join(" in ");
  }
}

export const formatSets = (sets: WorkoutSet[], measure: Measure) => sets.map((s) => formatSet(s, measure)).join(" · ");

// "Thu 3 Dec" / "Today" / "Yesterday" (today from useToday(), so server and device agree)
export function dayLabel(date: string, today: string) {
  if (date === today) return "Today";
  if (date === formatDate(subDays(toDate(today), 1))) return "Yesterday";
  return toDate(date).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

// "today" / "yesterday" / "3 days ago"
export function ago(date: string, today: string) {
  const d = differenceInCalendarDays(toDate(today), toDate(date));
  return d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`;
}

/* -------------------------------- Numbers -------------------------------- */

// Estimated one-rep max (Epley), rounded to 0.5 kg
export function e1rm(weightKg: number, reps: number) {
  const v = reps === 1 ? weightKg : weightKg * (1 + reps / 30);
  return Math.round(v * 2) / 2;
}

/**
 * How good a set is, by measure, so the best one can be picked:
 * weight × reps by estimated 1RM, reps by reps (then load), time by seconds, distance by metres.
 */
export function setScore(s: WorkoutSet, measure: Measure) {
  switch (measure) {
    case "weight_reps":
      return s.weightKg ? e1rm(s.weightKg, s.reps ?? 0) : (s.reps ?? 0) / 100;
    case "reps":
      return (s.reps ?? 0) + s.weightKg / 1000;
    case "time":
      return (s.durationSecs ?? 0) + s.weightKg / 1000;
    case "distance_time":
      return s.distanceM ?? (s.durationSecs ?? 0) / 1000;
  }
}

const bestSet = (sets: WorkoutSet[], measure: Measure) =>
  sets.reduce<WorkoutSet | null>((b, s) => (!b || setScore(s, measure) > setScore(b, measure) ? s : b), null);

// Kilos moved in an entry / a session (weighted reps only)
const entryVolume = (e: WorkoutEntry) => (e.measure === "weight_reps" || e.measure === "reps" ? e.sets.reduce((s, x) => s + (x.reps ?? 0) * x.weightKg, 0) : 0);
export const volumeOf = (a: Activity) => a.entries.reduce((s, e) => s + entryVolume(e), 0);

// Minutes of timed cardio (distance + time exercises) in a session
const cardioMinsOf = (a: Activity) =>
  a.entries.filter((e) => e.measure === "distance_time").reduce((s, e) => s + e.sets.reduce((t, x) => t + (x.durationSecs ?? 0), 0), 0) / 60;

export const setCount = (a: Activity) => a.entries.reduce((s, e) => s + e.sets.length, 0);

// Sum a field over sessions in [from, until)
function sumBetween(list: Activity[], from: string, until: string, f: (a: Activity) => number) {
  return list.filter((a) => a.date >= from && a.date < until).reduce((s, a) => s + f(a), 0);
}

/** The most recent sets of each exercise (to show "last time" while logging) */
export function lastPerformance(list: Activity[]): LastSets {
  const out: LastSets = {};
  for (const a of list) for (const e of a.entries) if (!out[e.exerciseId] && e.sets.length) out[e.exerciseId] = e.sets;
  return out;
}

/* ------------------------------- Exercises ------------------------------- */

export type ExerciseStats = {
  sessions: number;
  lastDate: string | null;
  lastSets: WorkoutSet[];
  best: { set: WorkoutSet; date: string } | null;
  /** Average "how it felt" over the sessions that had one */
  feel: number | null;
  feels: number;
};

/** Per exercise id: how often, when last, the best set and the average feel */
export function exerciseStats(list: Activity[]): Map<string, ExerciseStats> {
  const out = new Map<string, ExerciseStats & { feelSum: number }>();
  for (const a of list) {
    for (const e of a.entries) {
      const st = out.get(e.exerciseId) ?? { sessions: 0, lastDate: null, lastSets: [], best: null, feel: null, feels: 0, feelSum: 0 };
      st.sessions++;
      if (!st.lastDate) {
        st.lastDate = a.date;
        st.lastSets = e.sets;
      }
      const top = bestSet(e.sets, e.measure);
      if (top && (!st.best || setScore(top, e.measure) > setScore(st.best.set, e.measure))) st.best = { set: top, date: a.date };
      if (e.feel) {
        st.feels++;
        st.feelSum += e.feel;
        st.feel = Math.round((st.feelSum / st.feels) * 10) / 10;
      }
      out.set(e.exerciseId, st);
    }
  }
  return out;
}

/** One exercise across sessions, oldest first: the best set and a chartable value */
export function exerciseHistory(list: Activity[], exercise: Pick<Exercise, "id" | "measure">) {
  const rows: { date: string; label: string; value: number; top: string; sets: WorkoutSet[]; volume: number; feel: number | null }[] = [];
  for (const a of list) {
    for (const e of a.entries) {
      if (e.exerciseId !== exercise.id || !e.sets.length) continue;
      const top = bestSet(e.sets, exercise.measure)!;
      rows.push({
        date: a.date,
        label: short(a.date),
        value: chartValue(top, exercise.measure),
        top: formatSet(top, exercise.measure),
        sets: e.sets,
        volume: entryVolume(e),
        feel: e.feel,
      });
    }
  }
  return rows.reverse();
}

/** What the progress chart plots for a measure */
export const CHART_METRIC: Record<Measure, string> = {
  weight_reps: "Est. 1RM (kg)",
  reps: "Best set (reps)",
  time: "Longest set (s)",
  distance_time: "Longest distance (m)",
};

function chartValue(s: WorkoutSet, measure: Measure) {
  switch (measure) {
    case "weight_reps":
      return s.weightKg ? e1rm(s.weightKg, s.reps ?? 0) : (s.reps ?? 0);
    case "reps":
      return s.reps ?? 0;
    case "time":
      return s.durationSecs ?? 0;
    case "distance_time":
      return s.distanceM ?? 0;
  }
}

/** Best set per exercise, newest records first */
export function personalRecords(list: Activity[], exercises: Exercise[], now: string) {
  const stats = exerciseStats(list);
  const recent = formatDate(subDays(toDate(now), 13));
  return exercises
    .flatMap((x) => {
      const best = stats.get(x.id)?.best;
      if (!best) return [];
      return [{ id: x.id, exercise: x.name, measure: x.measure, label: formatSet(best.set, x.measure), e1rm: x.measure === "weight_reps" && best.set.weightKg ? e1rm(best.set.weightKg, best.set.reps ?? 0) : null, date: best.date, isNew: best.date >= recent }];
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Sets per muscle group over the last 7 days (muscles from your library) */
export function muscleSets(list: Activity[], now: string) {
  const from = formatDate(subDays(toDate(now), 6));
  const counts = new Map<string, number>();
  for (const a of list) if (a.date >= from && a.date <= now) for (const e of a.entries) {
    const m = e.muscle || "Other";
    counts.set(m, (counts.get(m) ?? 0) + e.sets.length);
  }
  return [...counts.entries()]
    .map(([name, sets]) => ({ name, sets, color: name === "Other" ? "var(--muted-foreground)" : muscleColor(name) }))
    .sort((a, b) => b.sets - a.sets);
}

/** Kilos lifted, sets and cardio minutes per week (oldest first) */
export function weeklyStrength(list: Activity[], weeks: number, now: string) {
  const today = toDate(now);
  return Array.from({ length: weeks }, (_, i) => {
    const start = weekStart(subWeeks(today, weeks - 1 - i));
    const from = formatDate(start);
    const until = formatDate(addDays(start, 7));
    const inWeek = list.filter((a) => a.date >= from && a.date < until);
    return {
      week: short(from),
      volume: Math.round(inWeek.reduce((s, a) => s + volumeOf(a), 0)),
      sets: inWeek.reduce((s, a) => s + setCount(a), 0),
      cardio: Math.round(inWeek.reduce((s, a) => s + cardioMinsOf(a), 0)),
    };
  });
}

/* -------------------------------- The week ------------------------------- */

/** Headline numbers: this week vs last week (Mon–Sun) */
export function weekSummary(list: Activity[], now: string) {
  const today = toDate(now);
  const thisWeek = formatDate(weekStart(today));
  const lastWeek = formatDate(weekStart(subWeeks(today, 1)));
  const tomorrow = formatDate(addDays(today, 1));
  const monthStart = `${now.slice(0, 8)}01`;
  const sessions = (from: string, until: string) => list.filter((a) => a.date >= from && a.date < until).length;
  return {
    sessions: sessions(thisWeek, tomorrow),
    sessionsLastWeek: sessions(lastWeek, thisWeek),
    mins: sumBetween(list, thisWeek, tomorrow, (a) => a.durationMins),
    minsLastWeek: sumBetween(list, lastWeek, thisWeek, (a) => a.durationMins),
    volume: Math.round(sumBetween(list, thisWeek, tomorrow, volumeOf)),
    volumeLastWeek: Math.round(sumBetween(list, lastWeek, thisWeek, volumeOf)),
    sets: sumBetween(list, thisWeek, tomorrow, setCount),
    setsLastWeek: sumBetween(list, lastWeek, thisWeek, setCount),
    prsThisMonth: [...exerciseStats(list).values()].filter((s) => s.best && s.best.date >= monthStart && s.sessions > 1).length,
  };
}

/** Each day of the current week (Mon..Sun) with its sessions */
export function weekPlan(list: Activity[], now: string) {
  const start = weekStart(toDate(now));
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(start, i);
    const date = formatDate(day);
    const sessions = list.filter((a) => a.date === date);
    return {
      date,
      label: day.toLocaleDateString("en-US", { weekday: "short" }),
      dayNum: day.getDate(),
      sessions,
      mins: sessions.reduce((s, a) => s + a.durationMins, 0),
      isToday: date === now,
      isFuture: date > now,
    };
  });
}

/** Weeks in a row (before this one) that hit the weekly goal, plus this week if it already has */
export function goalStreak(list: Activity[], now: string) {
  const today = toDate(now);
  let streak = 0;
  for (let w = 1; w < 52; w++) {
    const from = formatDate(weekStart(subWeeks(today, w)));
    const until = formatDate(weekStart(subWeeks(today, w - 1)));
    if (list.filter((a) => a.date >= from && a.date < until).length < WEEKLY_GOAL) break;
    streak++;
  }
  if (list.filter((a) => a.date >= formatDate(weekStart(today))).length >= WEEKLY_GOAL) streak++;
  return streak;
}

/** Next template in the rotation: the one after the template you trained last */
export function nextTemplate(templates: WorkoutTemplate[], list: Activity[]) {
  if (!templates.length) return null;
  const last = list.find((a) => a.templateId && templates.some((t) => t.id === a.templateId));
  const i = last ? templates.findIndex((t) => t.id === last.templateId) : -1;
  const template = templates[(i + 1) % templates.length];
  const lastDone = list.find((a) => a.templateId === template.id)?.date ?? null;
  return { template, lastDone };
}

/** When each template was last done */
export function templateLastDone(templates: WorkoutTemplate[], list: Activity[]) {
  return Object.fromEntries(templates.map((t) => [t.id, list.find((a) => a.templateId === t.id)?.date ?? null]));
}
