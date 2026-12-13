import "server-only";
import { cache } from "react";
import { subDays } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/user/getUser_server";
import { formatDate } from "@/lib/mics/date";
import { getTodosData } from "@/app/progress/store/main";
import { getActivities } from "@/app/activity/store/main";
import { getSleepEntries } from "@/app/sleep/store/main";
import { getLatestEntry } from "@/app/journal/store/main";
import { getRecentLessons } from "@/app/lessons/store/main";
import { getRecipes } from "@/app/recipes/store/main";
import { CONNECTION_DAYS } from "@/constants/main/overview";

// Lesson dates in the window (one entry per lesson)
async function getLessonDates(days: number): Promise<string[]> {
  const user = await getUser();
  if (!user) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("lessons")
    .select("date")
    .eq("user_id", user.id)
    .gte("date", formatDate(subDays(new Date(), days)));
  return (data ?? []).map((r) => r.date as string);
}

// Everything the overview needs, fetched in parallel
/*
 * The Overview streams: each card loads its own part (below) and shows as soon as it arrives.
 * Every loader is wrapped in React's cache(), so within one page load a query runs once however
 * many cards need it (the day score and the insights reuse what the cards already loaded).
 */
export const loadTodos = cache(() => getTodosData());
export const loadActivities = cache(() => getActivities(CONNECTION_DAYS));
export const loadSleep = cache(() => getSleepEntries(CONNECTION_DAYS));
export const loadLessonDates = cache(() => getLessonDates(CONNECTION_DAYS));
export const loadLatestEntry = cache(() => getLatestEntry().catch(() => null));
export const loadRecentLessons = cache(() => getRecentLessons(3).catch(() => []));
export const loadRecentRecipes = cache(async () => {
  const recipes = await getRecipes().catch(() => []);
  return [...recipes].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4);
});

/** Everything, for what draws on every area (day score, insights) */
export const getOverviewData = cache(async () => {
  const [todos, activity, sleep, lessonDates, latestEntry, recentLessons, recentRecipes] = await Promise.all([
    loadTodos(),
    loadActivities(),
    loadSleep(),
    loadLessonDates(),
    loadLatestEntry(),
    loadRecentLessons(),
    loadRecentRecipes(),
  ]);
  return {
    // The user's own today (their saved time zone), as noon server time so date maths lands on that day.
    // Without it the day score and insights followed the server's clock (UTC on Vercel).
    now: todos.today ? new Date(`${todos.today}T12:00:00`) : new Date(),
    taskDays: todos.stats?.days ?? [],
    todayTasks: todos.todayTasks,
    mustWeek: todos.mustWeek,
    upcoming: todos.upcoming,
    latestEntry,
    recentLessons,
    recentRecipes,
    streak: todos.stats?.streak ?? 0,
    activities: activity.activities,
    sleep: sleep.entries,
    lessonDates,
    error: todos.error ?? activity.error ?? sleep.error,
  };
});
