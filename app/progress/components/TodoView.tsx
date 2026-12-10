import { Suspense, cache } from "react";
import { Flame } from "lucide-react";
import PageHeader from "@/app/components/PageHeader";
import HeaderStat from "@/app/components/HeaderStat";
import LoadError from "@/app/components/LoadError";
import { getTodosData } from "@/app/progress/store/main";
import { TasksProvider } from "./TodayProvider";
import { TaskBoard } from "./TaskBoard";
import ProgressTracker from "./Util/ProgressTracker";
import FocusTip from "./Util/FocusTip";
import { StatTiles } from "./Insights/StatTiles";
import { InsightsSection } from "./Insights/InsightsSection";
import { StreakSkeleton, TodoBodySkeleton } from "./PageSkeleton";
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
        <div className="reveal grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,2.4fr)_minmax(0,1fr)]">
          <TaskBoard series={data.series} />
          <aside className="space-y-6">
            <ProgressTracker />
            <FocusTip />
          </aside>
        </div>
      </TasksProvider>

      {data.stats && (
        <div className="reveal">
          <InsightsSection stats={data.stats} />
        </div>
      )}
    </>
  );
}

/**
 * The To-do page, drawn by both the route's loading screen (`loading`) and the page (which
 * streams the streak and the board in behind the same placeholders). One component for both,
 * so the page taking over from the loading screen changes nothing on screen.
 */
export function TodoView({ loading }: { loading?: boolean }) {
  return (
    <>
      <PageHeader
        title="To-do"
        subtitle="Every task in one place: one-offs, routines and non-negotiables."
        aside={
          loading ? (
            <StreakSkeleton />
          ) : (
            <Suspense fallback={<StreakSkeleton />}>
              <Streak />
            </Suspense>
          )
        }
      />
      {loading ? (
        <TodoBodySkeleton />
      ) : (
        <Suspense fallback={<TodoBodySkeleton />}>
          <Body />
        </Suspense>
      )}
    </>
  );
}
