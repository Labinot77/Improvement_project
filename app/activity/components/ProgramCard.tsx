"use client";

import { motion } from "motion/react";
import { stagger } from "@/lib/motion";
import { Pencil, Play, Plus } from "lucide-react";
import { useModal } from "@/providers/Modalprovider";
import { ACTIVITY_COLOR } from "@/constants/fitness";
import type { WorkoutSet, WorkoutTemplate } from "@/types/fitness";
import { useToday } from "@/lib/today";

type Last = Record<string, Pick<WorkoutSet, "reps" | "weightKg">[]>;
type Props = {
  templates: WorkoutTemplate[];
  next: { template: WorkoutTemplate; lastDone: string | null } | null;
  last: Last;
  known: string[];
};

// "3 days ago" style label
function ago(date: string | null, today: string) {
  if (!date) return "Not done yet";
  const days = Math.round((new Date(`${today}T12:00:00`).getTime() - new Date(`${date}T12:00:00`).getTime()) / 86_400_000);
  return days === 0 ? "Last done today" : days === 1 ? "Last done yesterday" : `Last done ${days} days ago`;
}

// Hero: next workout in the program, with last numbers and a start button
export function ProgramCard({ templates, next, last, known }: Props) {
  const today = useToday();
  const { open } = useModal();
  const start = (template?: WorkoutTemplate) => open("workout_form", { template, last, known });

  return (
    <section className="@container relative overflow-hidden rounded-xl border border-border bg-card p-5 shadow-card sm:p-6">
      {/* Up next and the program sit side by side only when the card is wide enough */}
      <div className="relative grid gap-6 @2xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Up next */}
        <div>
          <p className="text-xs font-medium text-brand">Up next</p>
          {next ? (
            <>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight">{next.template.name}</h2>
              <p className="mt-1 text-muted-foreground">{ago(next.lastDone, today)}</p>
              <ul className="mt-6 space-y-2">
                {next.template.exercises.map((e, i) => {
                  const prev = last[e.name];
                  const top = prev?.reduce((b, s) => (s.weightKg > b.weightKg ? s : b), prev[0]);
                  return (
                    <motion.li
                      key={e.name + i}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={stagger(i)}
                      className="flex items-center gap-3 rounded-lg bg-muted px-4 py-3"
                    >
                      <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-foreground/[0.06] text-xs tabular-nums text-muted-foreground">
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-foreground">{e.name}</span>
                      <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                        {e.sets}×{e.reps}
                        {top && <span className="ml-2 text-muted-foreground">· last {top.weightKg}kg</span>}
                      </span>
                    </motion.li>
                  );
                })}
              </ul>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => start(next.template)}
                  className="inline-flex h-10 items-center gap-2 rounded-lg px-4 font-medium text-primary-foreground transition hover:opacity-90"
                  style={{ background: ACTIVITY_COLOR }}
                >
                  <Play className="size-4 fill-current" /> Start {next.template.name}
                </button>
                <button
                  type="button"
                  onClick={() => start()}
                  className="h-10 rounded-lg border border-border px-4 text-foreground/80 transition hover:bg-muted hover:text-foreground"
                >
                  Free workout
                </button>
              </div>
            </>
          ) : (
            <>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight">Set up your program</h2>
              <p className="mt-2 max-w-md text-muted-foreground">
                Add the workouts you rotate through (Push, Pull, Legs…). The next one is suggested here with last
                time&apos;s weights.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => open("template_form", {})}
                  className="inline-flex h-10 items-center gap-2 rounded-lg px-4 font-medium text-primary-foreground"
                  style={{ background: ACTIVITY_COLOR }}
                >
                  <Plus className="size-4" /> Create first workout
                </button>
                <button
                  type="button"
                  onClick={() => start()}
                  className="h-10 rounded-lg border border-border px-4 text-foreground/80 hover:border-border"
                >
                  Log a free workout
                </button>
              </div>
            </>
          )}
        </div>

        {/* Program rotation */}
        <div className="rounded-lg bg-muted p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-foreground">Your program</p>
            <button
              type="button"
              onClick={() => open("template_form", {})}
              data-touch
              className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
            >
              <Plus className="size-4" /> Add day
            </button>
          </div>
          {templates.length === 0 ? (
            <p className="mt-6 text-sm text-muted-foreground">No program days yet.</p>
          ) : (
            <ol className="mt-4 space-y-2">
              {templates.map((t, i) => {
                const isNext = next?.template.id === t.id;
                return (
                  <li
                    key={t.id}
                    className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 ${isNext ? "bg-primary/10 ring-1 ring-primary/30" : "bg-foreground/[0.03]"}`}
                  >
                    <span className="text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                    <button type="button" onClick={() => start(t)} className="min-w-0 flex-1 truncate text-left text-foreground hover:text-brand">
                      {t.name}
                      <span className="ml-2 text-xs text-muted-foreground">{t.exercises.length} exercises</span>
                    </button>
                    {isNext && <span className="text-xs text-brand">next</span>}
                    <button
                      type="button"
                      aria-label={`Edit ${t.name}`}
                      onClick={() => open("template_form", { template: t })}
                      className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}
