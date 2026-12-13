"use client";

import { useState } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import LoadError from "@/app/components/LoadError";
import { ACTIVITY_TABS, type ActivityTab } from "@/constants/fitness";
import { replaceQuery } from "@/lib/urlState";
import type { Activity, Exercise, WorkoutTemplate } from "@/types/fitness";
import { TrainTab } from "./tabs/Train";
import { ExercisesTab } from "./tabs/Exercises";
import { TryOutTab } from "./tabs/TryOut";
import { ProgressTab } from "./tabs/Progress";
import { HistoryTab } from "./tabs/History";

type Props = {
  initialTab: ActivityTab;
  activities: Activity[];
  exercises: Exercise[];
  templates: WorkoutTemplate[];
  error: string | null;
};

/** The tab bar; also drawn (static) by the loading screen so nothing moves when data arrives */
export function TabNav({ value, onChange, counts }: { value: ActivityTab; onChange?: (t: ActivityTab) => void; counts?: Partial<Record<ActivityTab, number>> }) {
  return (
    <Tabs value={value} onValueChange={(v) => onChange?.(v as ActivityTab)}>
      <TabsList aria-label="Physical Activity sections" className="h-10 [scrollbar-width:none] w-full justify-start overflow-x-auto sm:w-fit">
        {ACTIVITY_TABS.map((t) => (
          <TabsTrigger key={t.id} value={t.id} className="flex-none px-3.5 sm:px-4">
            {t.label}
            {counts?.[t.id] ? <span className="rounded-full bg-primary/15 px-1.5 text-2xs font-semibold tabular-nums text-brand">{counts[t.id]}</span> : null}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

/** Physical Activity: five tabs over the same data; the tab is kept in the URL */
export function ActivityApp({ initialTab, activities, exercises, templates, error }: Props) {
  const [tab, setTab] = useState<ActivityTab>(initialTab);
  const trying = exercises.filter((x) => x.status === "trying").length;

  function go(t: ActivityTab) {
    setTab(t);
    replaceQuery({ tab: t === "train" ? null : t });
  }

  return (
    <div className="space-y-6">
      <TabNav value={tab} onChange={go} counts={{ try: trying }} />
      {error && <LoadError what="workouts" error={error} />}
      <div key={tab} className="reveal">
        {tab === "train" && <TrainTab activities={activities} templates={templates} onSeeAll={() => go("history")} onExercises={() => go("exercises")} hasExercises={exercises.length > 0} />}
        {tab === "exercises" && <ExercisesTab activities={activities} exercises={exercises} />}
        {tab === "try" && <TryOutTab activities={activities} exercises={exercises} />}
        {tab === "progress" && <ProgressTab activities={activities} exercises={exercises} />}
        {tab === "history" && <HistoryTab activities={activities} />}
      </div>
    </div>
  );
}
