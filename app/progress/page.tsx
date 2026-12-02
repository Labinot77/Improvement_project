import { Flame } from "lucide-react";
import PageHeader from "@/app/components/PageHeader";
import { getTodosData } from "@/app/progress/store/main";
import { getRoutine } from "@/app/progress/store/routine";
import { PAGE } from "@/constants/ui";
import { TodayProvider } from "./components/TodayProvider";
import { TodayTasks } from "./components/TodayTasks";
import { UpcomingTasks } from "./components/UpcomingTasks";
import ProgressTracker from "./components/Util/ProgressTracker";
import FocusTip from "./components/Util/FocusTip";
import { StatTiles } from "./components/Insights/StatTiles";
import { InsightsSection } from "./components/Insights/InsightsSection";
import { WeeklyRoutine } from "./components/WeeklyRoutine";
import HeaderStat from "@/app/components/HeaderStat";

// To-dos page: today's tasks, weekly non-negotiables, live progress and insights
export default async function TodosPage() {
  const [{ todayTasks, upcoming, stats, error }, routine] = await Promise.all([getTodosData(), getRoutine()]);
  const streak = stats?.streak ?? 0;

  return (
    <div className={PAGE}>
      <PageHeader
        title="To-do"
        subtitle="A clear place for everything that needs your attention."
        aside={<HeaderStat icon={<Flame />} value={`${streak} day streak`} hint={streak > 0 ? "Keep the momentum going" : "Finish today to start one"} />}
      />

      {error && (
        <p className="rounded-xl border border-destructive/20 bg-destructive/10 px-5 py-4 text-destructive">
          Couldn&apos;t load your tasks: {error}
        </p>
      )}

      {stats && <StatTiles stats={stats} />}

      <TodayProvider tasks={todayTasks}>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,2.15fr)_minmax(0,1fr)]">
          <div className="space-y-10">
            <TodayTasks />
            <UpcomingTasks tasks={upcoming} />
          </div>

          <aside className="space-y-6">
            <ProgressTracker />
            <FocusTip />
          </aside>
        </div>
      </TodayProvider>

      {routine.error ? (
        <p className="rounded-xl border border-destructive/20 bg-destructive/10 px-5 py-4 text-destructive">
          Couldn&apos;t load your weekly routine: {routine.error}
        </p>
      ) : (
        <WeeklyRoutine items={routine.items} checks={routine.checks} />
      )}

      {stats && <InsightsSection stats={stats} />}
    </div>
  );
}
