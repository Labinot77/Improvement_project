"use client";

import { useMemo, useOptimistic, useTransition } from "react";
import { Check, FlaskConical, Play, Plus, X } from "lucide-react";
import { useModal } from "@/providers/Modalprovider";
import { useToday } from "@/lib/today";
import { keepScroll } from "@/lib/keepScroll";
import { orThrow } from "@/lib/orThrow";
import { syncFailed } from "@/lib/syncError";
import { MEASURE_LABEL } from "@/constants/fitness";
import { CARD } from "@/constants/ui";
import { ago, exerciseStats, formatSets } from "@/app/activity/data/main";
import { setExerciseStatus } from "@/app/activity/actions/main";
import type { Activity, Exercise, ExerciseStatus } from "@/types/fitness";
import { Empty, FeelDots, PRIMARY_BUTTON, SOFT_BUTTON } from "../ui";

type Props = { activities: Activity[]; exercises: Exercise[] };

/**
 * Try out: exercises you're testing before they join your routine. Log them like any other,
 * rate how each session felt, then adopt (into the library) or drop (archived, history kept).
 */
export function TryOutTab({ activities, exercises }: Props) {
  const today = useToday();
  const { open } = useModal();
  const [, startTransition] = useTransition();
  const stats = useMemo(() => exerciseStats(activities), [activities]);
  const trying = exercises.filter((x) => x.status === "trying");
  const [list, hide] = useOptimistic(trying, (state: Exercise[], id: string) => state.filter((x) => x.id !== id));

  // Leaves the list right away; comes back with an error toast if the server fails
  function decide(x: Exercise, status: ExerciseStatus) {
    startTransition(async () => {
      hide(x.id);
      try {
        await keepScroll(() => orThrow(setExerciseStatus(x.id, status)));
      } catch (err) {
        syncFailed(status === "active" ? "adopt the exercise" : "drop the exercise", () => decide(x, status), err);
      }
    });
  }

  const add = () => open("exercise_form", { status: "trying" });

  return (
    <div className="space-y-5">
      <section className={`${CARD} flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6`}>
        <div className="flex gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/12 text-brand">
            <FlaskConical className="size-5" />
          </span>
          <div>
            <h2 className="text-lg font-semibold">Trying something new?</h2>
            <p className="max-w-[60ch] text-sm text-muted-foreground">
              Add it here, log it in a few workouts and say how it felt each time. Then adopt it into your library or drop it. Dropped exercises keep their history in Archived.
            </p>
          </div>
        </div>
        <button type="button" onClick={add} className={`${PRIMARY_BUTTON} shrink-0`}>
          <Plus /> Try a new exercise
        </button>
      </section>

      {list.length === 0 ? (
        <section className={`${CARD} p-5`}>
          <Empty icon={<FlaskConical />}>Nothing on trial right now. Exercises you add here, or mark as “Trying it out”, show up in this list.</Empty>
        </section>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {list.map((x) => {
            const s = stats.get(x.id);
            return (
              <li key={x.id} className={`${CARD} flex flex-col p-5`}>
                <button type="button" onClick={() => open("exercise_detail", { exercise: x, activities })} className="cursor-pointer text-left">
                  <span className="block truncate text-lg font-semibold hover:underline">{x.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{[x.muscle, MEASURE_LABEL[x.measure], x.equipment].filter(Boolean).join(" · ")}</span>
                </button>

                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Trying since</dt>
                    <dd>{x.tryingSince ? ago(x.tryingSince, today) : "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Sessions</dt>
                    <dd className="tabular-nums">{s?.sessions ?? 0}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-muted-foreground">How it felt</dt>
                    <dd>
                      <FeelDots value={s?.feel ?? null} />
                    </dd>
                  </div>
                  {s?.lastSets.length ? (
                    <div className="col-span-2">
                      <dt className="text-xs text-muted-foreground">Last time ({ago(s.lastDate!, today)})</dt>
                      <dd className="truncate tabular-nums">{formatSets(s.lastSets, x.measure)}</dd>
                    </div>
                  ) : null}
                </dl>
                {x.notes && <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{x.notes}</p>}

                <div className="mt-auto flex flex-wrap gap-2 pt-5">
                  <button type="button" onClick={() => open("workout_form", { exerciseIds: [x.id] })} className={`${SOFT_BUTTON} flex-1`}>
                    <Play /> Log it
                  </button>
                  <button type="button" onClick={() => decide(x, "active")} className={`${SOFT_BUTTON} flex-1 border-primary/50 text-brand`}>
                    <Check /> Adopt
                  </button>
                  <button type="button" onClick={() => decide(x, "archived")} className={`${SOFT_BUTTON} flex-1`}>
                    <X /> Drop
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
