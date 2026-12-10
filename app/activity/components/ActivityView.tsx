import { Suspense, cache } from "react";
import { Plus } from "lucide-react";
import PageHeader from "@/app/components/PageHeader";
import OpenModalButton from "@/app/components/OpenModalButton";
import { getActivities, getTemplates } from "@/app/activity/store/main";
import {
  cardioSummary,
  exerciseNames,
  gymKpis,
  lastPerformance,
  loadRatio,
  muscleSets,
  nextTemplate,
  personalRecords,
  weekPlan,
  weekSummary,
  weeklyStrength,
} from "@/app/activity/data/main";
import { VOLUME_WEEKS, WEEKLY_GOAL } from "@/constants/fitness";
import { ActivityStats } from "./ActivityStats";
import { ProgramCard } from "./ProgramCard";
import { WeekPlanner } from "./WeekPlanner";
import { StrengthChart } from "./StrengthChart";
import { Records } from "./Records";
import { MuscleSets } from "./MuscleSets";
import { VolumeChart } from "./VolumeChart";
import { CardioCard } from "./CardioCard";
import { LoadGauge } from "./LoadGauge";
import { WorkoutLog } from "./WorkoutLog";
import { ActivityInsights } from "./ActivityInsights";
import { InsightsSkeleton, LogSkeleton, ProgramSkeleton, StatsSkeleton, WeekSkeleton } from "./PageSkeleton";
import LoadError from "@/app/components/LoadError";

const PRIMARY =
  "inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-gradient-brand px-4 text-sm font-medium text-primary-foreground shadow-glow transition hover:bg-gradient-brand-hover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

/*
 * Physical activity: this week up top, then the week and program, then history beside insights.
 * The header shows at once; each part streams in with its data. Workouts and program templates
 * load separately (the program card needs both); each is loaded once per request (cache).
 */
const loadActivities = cache(() => getActivities());
const loadTemplates = cache(() => getTemplates());

async function workouts() {
  const { activities, error } = await loadActivities();
  return { activities, error, last: lastPerformance(activities), known: exerciseNames(activities) };
}

/** Works straight away; once your workouts are in, the form also suggests your last sets */
function AddWorkoutButton({ last, known }: { last?: ReturnType<typeof lastPerformance>; known?: string[] }) {
  return (
    <OpenModalButton modal="workout_form" props={{ last, known }} className={PRIMARY}>
      <Plus className="size-4" /> Add workout
    </OpenModalButton>
  );
}

async function AddWorkout() {
  const { last, known } = await workouts();
  return <AddWorkoutButton last={last} known={known} />;
}

async function Stats() {
  const { activities, error } = await workouts();
  const k = gymKpis(activities);
  const week = weekSummary(activities);
  return (
    <>
      {error && <LoadError what="workouts" error={error} />}
      <div className="reveal">
      <ActivityStats
        sessions={week.sessions}
        sessionsLastWeek={week.sessionsLastWeek}
        mins={week.mins}
        minsLastWeek={week.minsLastWeek}
        km={week.km}
        kmLastWeek={week.kmLastWeek}
        tracksDistance={week.tracksDistance}
        volume={k.volumeThisWeek}
        volumeLastWeek={k.volumeLastWeek}
        prsThisMonth={k.prsThisMonth}
      />
      </div>
    </>
  );
}

async function Week() {
  const { activities, last, known } = await workouts();
  return (
    <div className="reveal grid">
      <WeekPlanner days={weekPlan(activities)} byType={weekSummary(activities).byType} last={last} known={known} />
    </div>
  );
}

async function Program() {
  const [{ activities, last, known }, templates] = await Promise.all([workouts(), loadTemplates()]);
  return (
    <div className="reveal grid">
      <ProgramCard templates={templates} next={nextTemplate(templates, activities)} last={last} known={known} />
    </div>
  );
}

async function Log() {
  const { activities, last, known } = await workouts();
  return (
    <div className="reveal">
      <WorkoutLog activities={activities} last={last} known={known} />
    </div>
  );
}

async function Insights() {
  const { activities, known } = await workouts();
  const cardio = cardioSummary(activities);
  const hasLifts = activities.some((a) => a.sets.length > 0);
  const panels = [
    ...(hasLifts
      ? [
          {
            id: "strength",
            label: "Strength",
            content: (
              <>
                <StrengthChart activities={activities} exercises={known} />
                <Records records={personalRecords(activities)} />
              </>
            ),
          },
          { id: "volume", label: "Volume", content: <VolumeChart rows={weeklyStrength(activities, VOLUME_WEEKS)} /> },
          { id: "muscles", label: "Muscles", content: <MuscleSets rows={muscleSets(activities)} /> },
        ]
      : []),
    { id: "load", label: "Load", content: <LoadGauge {...loadRatio(activities)} /> },
    ...(cardio.length ? [{ id: "cardio", label: "Cardio", content: <CardioCard rows={cardio} /> }] : []),
  ];
  return (
    <div className="reveal">
      <ActivityInsights panels={panels} />
    </div>
  );
}

/**
 * The Physical Activity page, drawn by both the route's loading screen (`loading`) and the page
 * (where each part streams in behind the same placeholder), so the page taking over changes
 * nothing on screen.
 */
export function ActivityView({ loading }: { loading?: boolean }) {
  const part = (placeholder: React.ReactNode, loaded: React.ReactNode) => (loading ? placeholder : <Suspense fallback={placeholder}>{loaded}</Suspense>);
  return (
    <>
      <PageHeader
        title="Physical Activity"
        subtitle={`Log sessions, follow your program and keep an eye on the week. Goal: ${WEEKLY_GOAL} sessions a week.`}
        aside={part(<AddWorkoutButton />, <AddWorkout />)}
      />

      {part(<StatsSkeleton />, <Stats />)}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        {part(<WeekSkeleton />, <Week />)}
        {part(<ProgramSkeleton />, <Program />)}
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {part(<LogSkeleton />, <Log />)}
        {part(<InsightsSkeleton />, <Insights />)}
      </div>
    </>
  );
}
