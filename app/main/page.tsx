import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { QuickActions } from "./components/home/QuickActions";
import { TodayCard } from "./components/home/TodayCard";
import { ActivityWidget, JournalWidget, LessonWidget, RecipesWidget, RoutineWidget, ScoreWidget, SleepWidget } from "./components/home/Widgets";
import { Insights } from "./components/home/Insights";
import { StaggerGrid } from "./components/home/Stagger";
import { getRoutine } from "@/app/progress/store/routine";
import { PillarCards } from "./components/PillarCards";
import { OverviewBoard } from "./components/OverviewBoard";
import { CoachNotes } from "./components/CoachNotes";
import { BalanceRadar } from "./components/BalanceRadar";
import { PillarTrend } from "./components/PillarTrend";
import { WeekdayScore } from "./components/WeekdayScore";
import { Connections } from "./components/Connections";

// Overview: your day at a glance, one card per area, deeper insights one click away
export default async function OverviewPage() {
  const [data, user, routine] = await Promise.all([getOverviewData(), getUser(), getRoutine()]);
  const score = scoreSummary(data);
  const long = buildDays(data, CONNECTION_DAYS);
  const name = user?.user_metadata?.user_name as string | undefined;

  return (
    <div className={PAGE}>
      <Greeting name={name} />
      <QuickActions />

      {data.error && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Some data couldn&apos;t load</AlertTitle>
          <AlertDescription>{data.error}</AlertDescription>
        </Alert>
      )}

      {/*
        Phones: one column in priority order (today, activity, sleep, journal, then the rest).
        12 columns on wide screens (fluid: cards grow with the window):
        Today (5, two rows tall) | Sleep (4)           | Activity (3)
                                 | Non-negotiables (4) | Day score (3)
        Recipes (5)              | Journal (4)         | Lessons (3)
      */}
      <StaggerGrid className="grid grid-cols-1 gap-4 md:grid-cols-6 xl:grid-cols-12 xl:gap-5">
        <TodayCard tasks={data.todayTasks} upcoming={data.upcoming} className="max-md:order-1 md:col-span-6 xl:col-span-5 xl:row-span-2" />
        <SleepWidget entries={data.sleep} className="max-md:order-3 md:col-span-6 lg:col-span-3 xl:col-span-4" />
        <ActivityWidget activities={data.activities} className="max-md:order-2 md:col-span-3 xl:col-span-3" />
        <RoutineWidget items={routine.items} checks={routine.checks} className="max-md:order-5 md:col-span-3 lg:col-span-3 xl:col-span-4" />
        <ScoreWidget score={score.today.score} weekAvg={score.weekAvg} className="max-md:order-6 md:col-span-3 xl:col-span-3" />

        <RecipesWidget recipes={data.recentRecipes} className="max-md:order-7 md:col-span-6 xl:col-span-5" />
        <JournalWidget entry={data.latestEntry} className="max-md:order-4 md:col-span-3 xl:col-span-4" />
        <LessonWidget lessons={data.recentLessons} className="max-md:order-8 md:col-span-3 xl:col-span-3" />
      </StaggerGrid>

      {/* Secondary: the full analysis, collapsed by default */}
      <Insights>
        <PillarCards cards={pillarCards(score.days)} />
        <OverviewBoard days={score.days} avg={score.avg} />
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <CoachNotes notes={coachNotes(data)} />
          <PillarTrend rows={pillarTrend(score.days)} />
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <BalanceRadar rows={weeklyBalance(score.days)} />
          <WeekdayScore rows={weekdayScores(long)} />
        </div>
        <Connections items={findConnections(data)} />
      </Insights>
    </div>
  );
}
