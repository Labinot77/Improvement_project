"use client";

import { motion } from "motion/react";
import { Plus } from "lucide-react";
import { useModal } from "@/providers/Modalprovider";
import { ACTIVITY_META, WEEKLY_GOAL } from "@/constants/fitness";
import type { ActivityType, WorkoutSet } from "@/types/fitness";
import { CARD } from "@/constants/ui";
import { formatMins, type weekPlan } from "@/app/activity/data/main";
import { Progress } from "@/components/ui/progress";
import { SPRING } from "@/lib/motion";

type Day = ReturnType<typeof weekPlan>[number];

type Props = {
  days: Day[];
  byType: { type: string; mins: number }[];
  last: Record<string, Pick<WorkoutSet, "reps" | "weightKg">[]>;
  known: string[];
};

/** Weekly overview: Mon–Sun with minutes per day (tap a day to log), plus how the week splits by activity. */
export function WeekPlanner({ days, byType, last, known }: Props) {
  const { open } = useModal();
  const done = days.reduce((s, d) => s + d.sessions.length, 0);
  const maxMins = Math.max(60, ...days.map((d) => d.mins));
  const total = byType.reduce((s, t) => s + t.mins, 0);

  return (
    <section className={`${CARD} flex flex-col p-5 sm:p-6`} aria-labelledby="week-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="week-title" className="text-lg font-semibold">
            This week
          </h2>
          <p className="text-sm text-muted-foreground">
            {done} of {WEEKLY_GOAL} sessions · tap a day to log one
          </p>
        </div>
        <Progress value={Math.min(100, (done / WEEKLY_GOAL) * 100)} className="mt-2 h-1.5 w-32" aria-label="Sessions this week" />
      </div>

      {/* Days: bar height = minutes that day */}
      <div className="mt-5 grid min-h-40 flex-1 grid-cols-7 gap-1.5 sm:gap-2.5">
        {days.map((d) => (
          <button
            key={d.date}
            type="button"
            disabled={d.isFuture}
            onClick={() => open("workout_form", { date: d.date, last, known })}
            aria-label={`${d.label} ${d.dayNum}: ${d.sessions.length ? `${d.sessions.length} session${d.sessions.length > 1 ? "s" : ""}, ${formatMins(d.mins)}` : "nothing logged"}. Log a workout`}
            className={`group flex h-full cursor-pointer flex-col items-center gap-2 rounded-lg p-1.5 transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent sm:p-2 ${d.isToday ? "bg-primary/[0.07]" : ""}`}
          >
            <span className={`text-xs ${d.isToday ? "font-medium text-foreground" : "text-muted-foreground"}`}>{d.label}</span>
            <div className="relative flex min-h-24 w-full max-w-10 flex-1 items-end overflow-hidden rounded-md bg-chart-track">
              {d.mins > 0 ? (
                <motion.div
                  className="w-full rounded-md bg-gradient-progress"
                  initial={{ height: 0 }}
                  animate={{ height: `${Math.max(10, (d.mins / maxMins) * 100)}%` }}
                  transition={SPRING}
                />
              ) : (
                !d.isFuture && <Plus className="absolute inset-x-0 bottom-2 mx-auto size-3.5 text-muted-foreground/60 transition-colors group-hover:text-foreground" />
              )}
            </div>
            <span className="flex h-4 items-center gap-0.5 text-sm leading-none" aria-hidden>
              {d.sessions.slice(0, 2).map((s) => (
                <span key={s.id}>{ACTIVITY_META[s.type].icon}</span>
              ))}
            </span>
            <span className="text-xs tabular-nums text-muted-foreground">{d.mins ? formatMins(d.mins) : d.dayNum}</span>
          </button>
        ))}
      </div>

      {/* Split by activity type */}
      {total > 0 && (
        <div className="mt-5 border-t border-border pt-4">
          <p className="mb-2 text-xs text-muted-foreground">Time by activity</p>
          <div className="flex h-2 overflow-hidden rounded-full bg-chart-track">
            {byType.map((t, i) => (
              <div
                key={t.type}
                className="h-full"
                style={{ width: `${(t.mins / total) * 100}%`, background: `var(--chart-${(i % 5) + 1})` }}
                title={`${t.type}: ${formatMins(t.mins)}`}
              />
            ))}
          </div>
          <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {byType.map((t, i) => (
              <li key={t.type} className="flex items-center gap-1.5">
                <span className="size-2 rounded-full" style={{ background: `var(--chart-${(i % 5) + 1})` }} />
                {ACTIVITY_META[t.type as ActivityType]?.icon} {t.type} · <span className="tabular-nums text-foreground">{formatMins(t.mins)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
