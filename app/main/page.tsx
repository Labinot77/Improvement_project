import { ChevronDown } from "lucide-react";
import { getOverviewData } from "@/app/main/store/main";
import { getUser } from "@/lib/user/getUser_server";
import { CONNECTION_DAYS } from "@/constants/main/overview";
import { PAGE } from "@/constants/ui";
import {
  buildDays,
  coachNotes,
  findConnections,
  pillarCards,
  pillarTrend,
  scoreSummary,
  weekdayScores,
  weeklyBalance,
} from "@/app/main/data/main";
import { Greeting } from "./components/home/Greeting";
import { TodayCard } from "./components/home/TodayCard";
import { ActivityWidget, JournalWidget, LessonWidget, RecipesWidget, ScoreWidget, SleepWidget } from "./components/home/Widgets";
import { PillarCards } from "./components/PillarCards";
import { OverviewBoard } from "./components/OverviewBoard";
import { CoachNotes } from "./components/CoachNotes";
import { BalanceRadar } from "./components/BalanceRadar";
import { PillarTrend } from "./components/PillarTrend";
import { WeekdayScore } from "./components/WeekdayScore";
import { Connections } from "./components/Connections";

// Dashboard: your day at a glance, one card per area, deeper insights one click away
export default async function DashboardPage() {
  const [data, user] = await Promise.all([getOverviewData(), getUser()]);
  const score = scoreSummary(data);
  const long = buildDays(data, CONNECTION_DAYS);
  const name = user?.user_metadata?.user_name as string | undefined;

  return (
    <div className={PAGE}>
      <Greeting name={name} />

      {data.error && (
        <p className="rounded-xl border border-destructive/25 bg-destructive/10 px-5 py-4 text-sm text-destructive">
          Some data couldn&apos;t load: {data.error}
        </p>
      )}

      <div className="grid gap-4 sm:gap-5 lg:grid-cols-3">
        <TodayCard tasks={data.todayTasks} upcoming={data.upcoming} />
        <div className="grid gap-4 sm:gap-5">
          <ScoreWidget score={score.today.score} weekAvg={score.weekAvg} />
          <LessonWidget lesson={data.latestLesson} />
        </div>

        <SleepWidget entries={data.sleep} />
        <ActivityWidget activities={data.activities} />
        <JournalWidget entry={data.latestEntry} />

        <RecipesWidget recipes={data.recentRecipes} />
      </div>

      {/* Secondary: the full analysis, collapsed by default */}
      <details id="insights" className="group scroll-mt-20">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl border border-border bg-card px-5 py-4 shadow-card transition-colors hover:bg-muted/50 sm:px-6 [&::-webkit-details-marker]:hidden">
          <span>
            <span className="block text-[15px] font-medium">Insights &amp; patterns</span>
            <span className="block text-sm text-muted-foreground">Trends across areas, your weekly balance, and what affects what.</span>
          </span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
        </summary>

        <div className="mt-5 space-y-5">
          <PillarCards cards={pillarCards(score.days)} />
          <OverviewBoard days={score.days} avg={score.avg} />
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
            <CoachNotes notes={coachNotes(data)} />
            <PillarTrend rows={pillarTrend(score.days)} />
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <BalanceRadar rows={weeklyBalance(score.days)} />
            <WeekdayScore rows={weekdayScores(long)} />
          </div>
          <Connections items={findConnections(data)} />
        </div>
      </details>
    </div>
  );
}
