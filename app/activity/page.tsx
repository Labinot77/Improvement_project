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
import { ActivityStats } from "./components/ActivityStats";
import { ProgramCard } from "./components/ProgramCard";
import { WeekPlanner } from "./components/WeekPlanner";
import { StrengthChart } from "./components/StrengthChart";
import { Records } from "./components/Records";
import { MuscleSets } from "./components/MuscleSets";
import { VolumeChart } from "./components/VolumeChart";
import { CardioCard } from "./components/CardioCard";
import { LoadGauge } from "./components/LoadGauge";
import { WorkoutLog } from "./components/WorkoutLog";
import { ActivityInsights } from "./components/ActivityInsights";
import { PAGE } from "@/constants/ui";
import LoadError from "@/app/components/LoadError";

const PRIMARY =
  "inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-gradient-brand px-4 text-sm font-medium text-primary-foreground shadow-glow transition hover:bg-gradient-brand-hover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

// Physical activity: this week up top, then the week and program, then history beside insights
export default async function ActivityPage() {
  const [{ activities, error }, templates] = await Promise.all([getActivities(), getTemplates()]);
  const k = gymKpis(activities);
  const week = weekSummary(activities);
  const last = lastPerformance(activities);
  const known = exerciseNames(activities);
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
    <div className={PAGE}>
      <PageHeader
        title="Physical Activity"
        subtitle={`Log sessions, follow your program and keep an eye on the week. Goal: ${WEEKLY_GOAL} sessions a week.`}
        aside={
          <OpenModalButton modal="workout_form" props={{ last, known }} className={PRIMARY}>
            <Plus className="size-4" /> Add workout
          </OpenModalButton>
        }
      />

      {error && <LoadError what="workouts" error={error} />}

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

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <WeekPlanner days={weekPlan(activities)} byType={week.byType} last={last} known={known} />
        <ProgramCard templates={templates} next={nextTemplate(templates, activities)} last={last} known={known} />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <WorkoutLog activities={activities} last={last} known={known} />
        <ActivityInsights panels={panels} />
      </div>
    </div>
  );
}
