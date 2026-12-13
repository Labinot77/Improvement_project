import { Suspense, cache } from "react";
import { Play } from "lucide-react";
import PageHeader from "@/app/components/PageHeader";
import OpenModalButton from "@/app/components/OpenModalButton";
import { getActivities, getExercises, getTemplates } from "@/app/activity/store/main";
import type { ActivityTab } from "@/constants/fitness";
import { ActivityApp } from "./ActivityApp";
import { ActivitySkeleton } from "./PageSkeleton";
import { PRIMARY_BUTTON } from "./ui";

/*
 * Physical activity: one Start button, then five tabs (Train, Exercises, Try out, Progress,
 * History). Workouts, the exercise library and templates load together once per request
 * (cache); tabs switch in the browser.
 */
const load = cache(async () => {
  const [{ activities, error }, { exercises, error: exError }, templates] = await Promise.all([getActivities(), getExercises(), getTemplates()]);
  return { activities, exercises, templates, error: error ?? exError };
});

async function Loaded({ tab }: { tab: ActivityTab }) {
  const { activities, exercises, templates, error } = await load();
  return <ActivityApp initialTab={tab} activities={activities} exercises={exercises} templates={templates} error={error} />;
}

/**
 * The Physical Activity page, drawn by both the route's loading screen (`loading`) and the page
 * (which streams the tabs in behind the same placeholder), so the swap changes nothing on screen.
 */
export function ActivityView({ loading, tab = "train" }: { loading?: boolean; tab?: ActivityTab }) {
  return (
    <>
      <PageHeader
        title="Physical Activity"
        subtitle="Start a workout, build your exercise library and see your progress."
        aside={
          <OpenModalButton modal="workout_form" props={{}} className={`${PRIMARY_BUTTON} w-full sm:w-auto`}>
            <Play /> Start workout
          </OpenModalButton>
        }
      />
      {loading ? (
        <ActivitySkeleton tab={tab} />
      ) : (
        <Suspense fallback={<ActivitySkeleton tab={tab} />}>
          <Loaded tab={tab} />
        </Suspense>
      )}
    </>
  );
}
