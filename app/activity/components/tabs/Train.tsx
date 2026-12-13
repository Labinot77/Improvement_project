"use client";

import { ChevronDown, ChevronRight, Flame, ListOrdered, Pencil, Play, Plus } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import { useModal } from "@/providers/Modalprovider";
import { useToday } from "@/lib/today";
import { ACTIVITY_META, OTHER_TYPES, WEEKLY_GOAL } from "@/constants/fitness";
import { CARD } from "@/constants/ui";
import { cn } from "@/lib/utils";
import { ago, formatMins, formatSet, goalStreak, lastPerformance, nextTemplate, setCount, templateLastDone, weekPlan } from "@/app/activity/data/main";
import type { Activity, WorkoutTemplate } from "@/types/fitness";
import { PRIMARY_BUTTON, SOFT_BUTTON, TryingBadge } from "../ui";

type Props = {
  activities: Activity[];
  templates: WorkoutTemplate[];
  hasExercises: boolean;
  onSeeAll: () => void;
  onExercises: () => void;
};

/** Train: what to do next (templates), this week, and your latest sessions */
export function TrainTab({ activities, templates, hasExercises, onSeeAll, onExercises }: Props) {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <StartCard activities={activities} templates={templates} hasExercises={hasExercises} onExercises={onExercises} />
      <div className="grid gap-6">
        <WeekCard activities={activities} />
        <RecentCard activities={activities} onSeeAll={onSeeAll} />
      </div>
    </div>
  );
}

function OtherActivityMenu() {
  const { open } = useModal();
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button type="button" className={SOFT_BUTTON}>
          Log other activity <ChevronDown />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-48 rounded-xl border-border bg-popover p-1 shadow-pop">
        {OTHER_TYPES.map((t) => (
          <DropdownMenuItem key={t} onSelect={() => open("workout_form", { type: t })} className="cursor-pointer gap-2.5 rounded-lg py-2">
            <span aria-hidden>{ACTIVITY_META[t].icon}</span> {t}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Up next from your templates, the other templates, or an empty workout */
function StartCard({ activities, templates, hasExercises, onExercises }: Omit<Props, "onSeeAll">) {
  const today = useToday();
  const { open } = useModal();
  const next = nextTemplate(templates, activities);
  const last = lastPerformance(activities);
  const lastDone = templateLastDone(templates, activities);

  const start = (template?: WorkoutTemplate) => open("workout_form", { template });

  return (
    <section className={`${CARD} @container p-5 sm:p-6`} aria-labelledby="start-title">
      {next ? (
        <>
          <p className="text-xs font-medium text-brand">Up next</p>
          <div className="mt-1.5 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="start-title" className="truncate text-2xl font-semibold tracking-tight">
                {next.template.name}
              </h2>
              <p className="mt-0.5 text-sm text-muted-foreground">{next.lastDone ? `Last done ${ago(next.lastDone, today)}` : "Not done yet"}</p>
            </div>
            <button type="button" onClick={() => open("template_form", { template: next.template })} className={SOFT_BUTTON} aria-label={`Edit ${next.template.name}`}>
              <Pencil /> Edit
            </button>
          </div>

          <ol className="mt-5 space-y-1.5">
            {next.template.exercises.map((e, i) => {
              const prev = last[e.exerciseId];
              const best = prev?.reduce((b, s) => (s.weightKg > b.weightKg || (s.reps ?? 0) > (b.reps ?? 0) ? s : b), prev[0]);
              return (
                <li key={`${e.exerciseId}-${i}`} className="flex items-center gap-3 rounded-lg bg-muted px-3.5 py-2.5">
                  <span className="grid size-6 shrink-0 place-items-center rounded-md bg-foreground/[0.06] text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                  <span className="flex min-w-0 flex-1 items-center gap-2">
                    <span className="truncate">{e.name}</span>
                    {e.status === "trying" && <TryingBadge />}
                  </span>
                  <span className="shrink-0 text-right text-sm tabular-nums text-muted-foreground">
                    {e.sets}
                    {e.reps ? ` × ${e.reps}` : e.secs ? ` × ${e.secs}s` : " sets"}
                    {best && <span className="hidden text-xs @md:inline"> · last {formatSet(best, e.measure)}</span>}
                  </span>
                </li>
              );
            })}
          </ol>

          <button type="button" onClick={() => start(next.template)} className={`${PRIMARY_BUTTON} mt-5 h-11 w-full`}>
            <Play /> Start {next.template.name}
          </button>

          {templates.length > 1 && (
            <div className="mt-6">
              <h3 className="mb-2 text-sm font-medium">Your templates</h3>
              <ul className="grid gap-2 @lg:grid-cols-2">
                {templates
                  .filter((t) => t.id !== next.template.id)
                  .map((t) => (
                    <li key={t.id} className="flex items-center gap-1 rounded-lg border border-border">
                      <button type="button" onClick={() => start(t)} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-muted">
                        <Play className="size-4 shrink-0 text-brand" />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium">{t.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {t.exercises.length} exercise{t.exercises.length === 1 ? "" : "s"} · {lastDone[t.id] ? ago(lastDone[t.id]!, today) : "not done yet"}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => open("template_form", { template: t })}
                        aria-label={`Edit ${t.name}`}
                        data-touch
                        className="mr-1 grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <Pencil className="size-4" />
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-5">
            <button type="button" onClick={() => start()} className={SOFT_BUTTON}>
              <Plus /> Empty workout
            </button>
            <button type="button" onClick={() => open("template_form", {})} className={SOFT_BUTTON}>
              <ListOrdered /> New template
            </button>
            <OtherActivityMenu />
          </div>
        </>
      ) : (
        <>
          <h2 id="start-title" className="text-xl font-semibold tracking-tight">
            Start training
          </h2>
          <ol className="mt-4 space-y-3 text-sm">
            {[
              { done: hasExercises, title: "Build your exercise library", body: "Add the exercises you do. Each one is yours: name, muscle group and how it's measured.", action: hasExercises ? null : { label: "Open Exercises", run: onExercises } },
              { done: false, title: "Make a template", body: "Group exercises into a workout you repeat, like Push, Pull or Legs. Templates rotate, so the next one is always up next here.", action: { label: "New template", run: () => open("template_form", {}) } },
              { done: false, title: "Or just start", body: "An empty workout lets you add exercises as you go, and create new ones on the spot.", action: { label: "Empty workout", run: () => start() } },
            ].map((s, i) => (
              <li key={s.title} className="flex gap-3 rounded-lg bg-muted/60 p-3.5">
                <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold", s.done ? "bg-gradient-brand text-primary-foreground" : "bg-foreground/[0.07] text-muted-foreground")}>
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{s.title}</span>
                  <span className="mt-0.5 block text-muted-foreground">{s.body}</span>
                  {s.action && (
                    <button type="button" onClick={s.action.run} className="mt-2 inline-flex cursor-pointer items-center gap-1 text-sm font-medium text-brand hover:underline">
                      {s.action.label} <ChevronRight className="size-3.5" />
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-5 flex flex-wrap gap-2">
            <OtherActivityMenu />
          </div>
        </>
      )}
    </section>
  );
}

/** Mon–Sun: a dot per session, tap a day to log one */
function WeekCard({ activities }: { activities: Activity[] }) {
  const today = useToday();
  const { open } = useModal();
  const days = weekPlan(activities, today);
  const done = days.reduce((s, d) => s + d.sessions.length, 0);
  const mins = days.reduce((s, d) => s + d.mins, 0);
  const streak = goalStreak(activities, today);

  return (
    <section className={`${CARD} p-5 sm:p-6`} aria-labelledby="week-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="week-title" className="text-lg font-semibold">
            This week
          </h2>
          <p className="text-sm text-muted-foreground">
            {done} of {WEEKLY_GOAL} sessions{mins ? ` · ${formatMins(mins)}` : ""}
          </p>
        </div>
        {streak > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-primary/12 px-2.5 py-1 text-xs font-medium text-brand">
            <Flame className="size-3.5" /> {streak} week{streak > 1 ? "s" : ""}
          </span>
        )}
      </div>
      <Progress value={Math.min(100, (done / WEEKLY_GOAL) * 100)} className="mt-3 h-1.5" aria-label="Sessions this week" />
      <div className="mt-4 grid grid-cols-7 gap-1.5">
        {days.map((d) => (
          <button
            key={d.date}
            type="button"
            disabled={d.isFuture}
            onClick={() => (d.sessions.length === 1 ? open("workout_form", { activity: d.sessions[0] }) : open("workout_form", { date: d.date }))}
            aria-label={`${d.label} ${d.dayNum}: ${d.sessions.length ? `${d.sessions.length} session${d.sessions.length > 1 ? "s" : ""}` : "log a session"}`}
            className={cn(
              "flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border py-2 text-xs transition-colors disabled:cursor-default disabled:opacity-45",
              d.isToday ? "border-primary/60" : "border-transparent",
              d.sessions.length ? "bg-primary/10" : "bg-muted/60 hover:bg-muted",
            )}
          >
            <span className="text-muted-foreground">{d.label.slice(0, 2)}</span>
            <span className="font-semibold tabular-nums">{d.dayNum}</span>
            <span className="flex h-2 gap-0.5" aria-hidden>
              {d.sessions.slice(0, 3).map((s) => (
                <span key={s.id} className="size-1.5 rounded-full" style={{ background: ACTIVITY_META[s.type]?.color ?? "var(--primary)" }} />
              ))}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** The last few sessions; tap to edit */
function RecentCard({ activities, onSeeAll }: { activities: Activity[]; onSeeAll: () => void }) {
  const today = useToday();
  const { open } = useModal();
  const recent = activities.slice(0, 4);
  return (
    <section className={`${CARD} p-5 sm:p-6`} aria-labelledby="recent-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="recent-title" className="text-lg font-semibold">
          Recent
        </h2>
        {activities.length > 0 && (
          <button type="button" onClick={onSeeAll} className="inline-flex cursor-pointer items-center gap-0.5 text-sm text-muted-foreground hover:text-foreground">
            All history <ChevronRight className="size-4" />
          </button>
        )}
      </div>
      {recent.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Your sessions will show up here.</p>
      ) : (
        <ul className="mt-3 space-y-1.5">
          {recent.map((a) => (
            <li key={a.id}>
              <button type="button" onClick={() => open("workout_form", { activity: a })} className="flex w-full cursor-pointer items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-muted">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-lg" aria-hidden>
                  {ACTIVITY_META[a.type]?.icon ?? "⚡"}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{a.workoutName ?? a.type}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[ago(a.date, today), formatMins(a.durationMins), a.entries.length ? `${a.entries.length} exercises · ${setCount(a)} sets` : a.distanceKm ? `${a.distanceKm} km` : null].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
