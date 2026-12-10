import { Suspense, cache } from "react";
import { Flame } from "lucide-react";
import PageHeader from "@/app/components/PageHeader";
import { getTodosData } from "@/app/progress/store/main";
import { PAGE } from "@/constants/ui";
import { TasksProvider } from "./components/TodayProvider";
import { TaskBoard } from "./components/TaskBoard";
import ProgressTracker from "./components/Util/ProgressTracker";
import FocusTip from "./components/Util/FocusTip";
import { StatTiles } from "./components/Insights/StatTiles";
import { InsightsSection } from "./components/Insights/InsightsSection";
import HeaderStat from "@/app/components/HeaderStat";
import LoadError from "@/app/components/LoadError";
import { StreakSkeleton, TodoBodySkeleton } from "./components/PageSkeleton";
import type { TodoTask } from "@/types/Progress/progress";

// One load per request, shared by the streak in the header and the board below
const load = cache(() => getTodosData());

async function Streak() {
  const streak = (await load()).stats?.streak ?? 0;
  return <HeaderStat icon={<Flame />} value={`${streak} day streak`} hint={streak > 0 ? "Keep the momentum going" : "Finish today to start one"} />;
}

async function Body() {
  const data = await load();

  // One list for every view; the same task can arrive from several of them
  const seen = new Set<string>();
  const tasks: TodoTask[] = [];
  for (const t of [...data.todayTasks, ...data.upcoming, ...data.overdue, ...data.completed, ...data.openTasks]) {
    const key = `${t.id}|${t.date}`;
    if (seen.has(key)) continue;
    seen.add(key);
    tasks.push(t);
  }

  return (
    <>
      {data.error && <LoadError what="tasks" error={data.error} />}

      {data.stats && <StatTiles stats={data.stats} />}

      <TasksProvider tasks={tasks} today={data.today}>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,2.4fr)_minmax(0,1fr)]">
          <TaskBoard series={data.series} />
          <aside className="space-y-6">
            <ProgressTracker />
            <FocusTip />
          </aside>
        </div>
      </TasksProvider>

      {data.stats && <InsightsSection stats={data.stats} />}
    </>
  );
}

// To-do: one list for every task (non-negotiables and recurring tasks included), live progress and insights.
// The header shows at once; the streak and the board stream in when the tasks are loaded.
export default function TodosPage() {
  return (
    <div className={PAGE}>
      <PageHeader
        title="To-do"
        subtitle="Every task in one place: one-offs, routines and non-negotiables."
        aside={
          <Suspense fallback={<StreakSkeleton />}>
            <Streak />
          </Suspense>
        }
      />
      <Suspense fallback={<TodoBodySkeleton />}>
        <Body />
      </Suspense>
    </div>
  );
}
