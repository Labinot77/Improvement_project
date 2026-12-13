import "server-only";
import { Suspense } from "react";
import { AlertCircle } from "lucide-react";
import { SkeletonChart } from "@/app/components/loading";
import { cn } from "@/lib/utils";
import { CARD } from "@/constants/ui";
import { CONNECTION_DAYS } from "@/constants/main/overview";
import { getUser } from "@/lib/user/getUser_server";
import {
  getOverviewData,
  loadActivities,
  loadLatestEntry,
  loadRecentLessons,
  loadRecentRecipes,
  loadSleep,
  loadTodos,
} from "@/app/main/store/main";
import { buildDays, coachNotes, findConnections, pillarCards, pillarTrend, scoreSummary, weekdayScores, weeklyBalance } from "@/app/main/data/main";
import { Greeting } from "./Greeting";
import { TodayCard } from "./TodayCard";
import { ActivityWidget, JournalWidget, LessonWidget, MustDoWidget, RecipesWidget, ScoreWidget, SleepWidget } from "./Widgets";
import { Insights } from "./Insights";
import { PillarCards } from "../PillarCards";
import { OverviewBoard } from "../OverviewBoard";
import { CoachNotes } from "../CoachNotes";
import { BalanceRadar } from "../BalanceRadar";
import { PillarTrend } from "../PillarTrend";
import { WeekdayScore } from "../WeekdayScore";
import { Connections } from "../Connections";

/*
 * The Overview's cards, each a server component that waits only for its own data (laid out and
 * wrapped in Suspense by Overview.tsx; placeholders in Placeholders.tsx). Loaders are cached per
 * request (store/main.ts), so cards that need the same data share one query. A card whose data
 * fails shows that in place; the rest of the page is unaffected.
 */

function CardError({ className, what, message }: { className?: string; what: string; message: string }) {
  return (
    <div role="alert" className={cn(CARD, "reveal flex items-start gap-3 p-6 text-sm", className)}>
      <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
      <div>
        <p className="font-medium">{what} couldn&apos;t load</p>
        <p className="mt-0.5 text-muted-foreground">{message}</p>
      </div>
    </div>
  );
}

/* ── Greeting: shows straight away; your name fills in when the session is read ── */

async function NamedGreeting() {
  const user = await getUser();
  return <Greeting name={user?.user_metadata?.user_name as string | undefined} />;
}
export function StreamedGreeting() {
  return (
    <Suspense fallback={<Greeting />}>
      <NamedGreeting />
    </Suspense>
  );
}

/* ── Cards ── */

export async function TodayCardData({ className }: { className: string }) {
  const todos = await loadTodos();
  if (todos.error && !todos.todayTasks.length) return <CardError className={className} what="Today's tasks" message={todos.error} />;
  return <TodayCard tasks={todos.todayTasks} upcoming={todos.upcoming} className={className} />;
}

export async function SleepCardData({ className }: { className: string }) {
  const sleep = await loadSleep();
  if (sleep.error) return <CardError className={className} what="Sleep" message={sleep.error} />;
  return <SleepWidget entries={sleep.entries} className={className} />;
}

export async function ActivityCardData({ className }: { className: string }) {
  const activity = await loadActivities();
  if (activity.error) return <CardError className={className} what="Activity" message={activity.error} />;
  return <ActivityWidget activities={activity.activities} className={className} />;
}

export async function MustDoCardData({ className }: { className: string }) {
  const todos = await loadTodos();
  if (todos.error && !todos.todayTasks.length) return <CardError className={className} what="Non-negotiables" message={todos.error} />;
  return <MustDoWidget tasks={todos.todayTasks.filter((t) => t.nonNegotiable)} week={todos.mustWeek} className={className} />;
}

export async function ScoreCardData({ className }: { className: string }) {
  const data = await getOverviewData();
  const score = scoreSummary(data, data.now);
  return <ScoreWidget score={score.today.score} weekAvg={score.weekAvg} className={className} />;
}

export async function RecipesCardData({ className }: { className: string }) {
  return <RecipesWidget recipes={await loadRecentRecipes()} className={className} />;
}

export async function JournalCardData({ className }: { className: string }) {
  return <JournalWidget entry={await loadLatestEntry()} className={className} />;
}

export async function LessonsCardData({ className }: { className: string }) {
  return <LessonWidget lessons={await loadRecentLessons()} className={className} />;
}

/* ── Insights: collapsed by default, so it streams last without anyone waiting on it ── */

async function InsightsData() {
  const data = await getOverviewData();
  const score = scoreSummary(data, data.now);
  const long = buildDays(data, CONNECTION_DAYS, data.now);
  return (
    <Insights>
      <PillarCards cards={pillarCards(score.days)} />
      <OverviewBoard days={score.days} avg={score.avg} />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <CoachNotes notes={coachNotes(data, data.now)} />
        <PillarTrend rows={pillarTrend(score.days)} />
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <BalanceRadar rows={weeklyBalance(score.days)} />
        <WeekdayScore rows={weekdayScores(long)} />
      </div>
      <Connections items={findConnections(data, data.now)} />
    </Insights>
  );
}
export function InsightsPlaceholder() {
  return (
    <Insights>
      <SkeletonChart height={260} />
    </Insights>
  );
}
export function StreamedInsights() {
  return (
    <Suspense fallback={<InsightsPlaceholder />}>
      <InsightsData />
    </Suspense>
  );
}
