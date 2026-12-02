"use client";

import { startOfWeek } from "date-fns";
import { motion } from "framer-motion";
import { Activity as ActivityIcon, BookOpen, Gauge, Moon, NotebookPen, UtensilsCrossed } from "lucide-react";
import { useModal } from "@/providers/Modalprovider";
import { useJournalModals } from "@/app/journal/components/useJournalModals";
import { useRecipeModals } from "@/app/recipes/components/UseRecipeModal";
import { formatDate, today } from "@/lib/mics/date";
import { formatDuration } from "@/app/sleep/data/main";
import { cover, formatTime } from "@/app/recipes/data/main";
import { TARGET_HOURS } from "@/constants/sleep/main";
import { WEEKLY_GOAL, ACTIVITY_META } from "@/constants/fitness";
import { moodOf } from "@/constants/journal";
import { CATEGORY_META } from "@/app/lessons/constants/Main";
import type { SleepEntry } from "@/types/sleep";
import type { Activity } from "@/types/fitness";
import type { JournalEntry } from "@/types/journal";
import type { Recipe } from "@/types/Recipies/main";
import type { Lesson } from "@/types/lessons";
import { Empty, LINK_BUTTON, Widget } from "./Widget";

const shortDate = (date: string) =>
  date === today()
    ? "Today"
    : new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

/* ------------------------------- Day score ------------------------------- */

export function ScoreWidget({ score, weekAvg }: { score: number | null; weekAvg: number | null }) {
  const R = 30;
  const C = 2 * Math.PI * R;
  return (
    <Widget title="Day score" icon={<Gauge />} href="#insights" linkLabel="Insights">
      <div className="flex flex-1 items-center gap-5">
        <div className="relative size-20 shrink-0">
          <svg viewBox="0 0 72 72" className="size-20 -rotate-90" aria-hidden>
            <circle cx="36" cy="36" r={R} fill="none" strokeWidth="6" className="stroke-chart-track" />
            <motion.circle
              cx="36"
              cy="36"
              r={R}
              fill="none"
              strokeWidth="6"
              strokeLinecap="round"
              stroke="var(--primary)"
              strokeDasharray={C}
              initial={{ strokeDashoffset: C }}
              animate={{ strokeDashoffset: C * (1 - (score ?? 0) / 100) }}
              transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
            />
          </svg>
          <span className="absolute inset-0 grid place-content-center text-xl font-semibold tabular-nums">{score ?? "—"}</span>
        </div>
        <div className="space-y-1 text-sm">
          <p className="text-muted-foreground">Tasks, sleep, movement and learning, combined.</p>
          <p>{weekAvg === null ? "Log something to start" : <>7-day average <span className="font-medium tabular-nums">{weekAvg}</span></>}</p>
        </div>
      </div>
    </Widget>
  );
}

/* --------------------------------- Sleep --------------------------------- */

export function SleepWidget({ entries }: { entries: SleepEntry[] }) {
  const { open } = useModal();
  const last = entries.find((e) => e.date === today()) ?? null;
  const byDate = new Map(entries.map((e) => [e.date, e.durationHours]));
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const date = formatDate(d);
    return { date, hours: byDate.get(date) ?? null, label: d.toLocaleDateString("en-GB", { weekday: "narrow" }) };
  });
  const logged = week.filter((w) => w.hours !== null).map((w) => w.hours as number);
  const avg = logged.length ? logged.reduce((a, b) => a + b, 0) / logged.length : null;
  const MAX = 10;

  return (
    <Widget title="Sleep" icon={<Moon />} href="/sleep">
      {last ? (
        <div>
          <p className="text-sm text-muted-foreground">Last night</p>
          <p className="mt-0.5 text-2xl font-semibold tabular-nums">{formatDuration(last.durationHours)}</p>
          <p className="text-sm text-muted-foreground">
            {last.bedtime} – {last.wakeTime} ·{" "}
            {last.durationHours >= TARGET_HOURS ? <span className="text-sage">on target</span> : `${formatDuration(TARGET_HOURS - last.durationHours)} short`}
          </p>
        </div>
      ) : (
        <Empty
          action={
            <button type="button" onClick={() => open("sleep_form", {})} className={LINK_BUTTON}>
              Log last night
            </button>
          }
        >
          Last night isn&apos;t logged yet.
        </Empty>
      )}

      {/* 7-night trend with the target line */}
      <div className="mt-auto pt-5">
        <div className="relative flex h-16 items-end gap-1.5">
          <span className="absolute inset-x-0 border-t border-dashed border-foreground/20" style={{ bottom: `${(TARGET_HOURS / MAX) * 100}%` }} />
          {week.map((w) => (
            <div key={w.date} className="flex h-full flex-1 items-end" title={w.hours ? `${shortDate(w.date)}: ${formatDuration(w.hours)}` : `${shortDate(w.date)}: not logged`}>
              <motion.div
                className={`w-full rounded-[4px] ${w.hours === null ? "bg-chart-track" : w.hours >= TARGET_HOURS ? "bg-primary" : "bg-primary/45"}`}
                initial={{ height: 0 }}
                animate={{ height: `${Math.max(6, ((w.hours ?? 0.6) / MAX) * 100)}%` }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex gap-1.5 text-center text-[11px] text-muted-foreground">
          {week.map((w) => (
            <span key={w.date} className="flex-1">
              {w.label}
            </span>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{avg ? `Averaging ${formatDuration(avg)} this week` : "No nights logged this week"}</p>
      </div>
    </Widget>
  );
}

/* ------------------------------- Activity -------------------------------- */

export function ActivityWidget({ activities }: { activities: Activity[] }) {
  const { open } = useModal();
  const monday = formatDate(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const week = activities.filter((a) => a.date >= monday);
  const mins = week.reduce((s, a) => s + a.durationMins, 0);
  const pct = Math.min(1, week.length / WEEKLY_GOAL);
  const latest = activities[0];
  const R = 30;
  const C = 2 * Math.PI * R;

  return (
    <Widget title="Physical activity" icon={<ActivityIcon />} href="/activity">
      <div className="flex items-center gap-5">
        <div className="relative size-20 shrink-0">
          <svg viewBox="0 0 72 72" className="size-20 -rotate-90" aria-hidden>
            <circle cx="36" cy="36" r={R} fill="none" strokeWidth="6" className="stroke-chart-track" />
            <motion.circle
              cx="36"
              cy="36"
              r={R}
              fill="none"
              strokeWidth="6"
              strokeLinecap="round"
              stroke="var(--primary)"
              strokeDasharray={C}
              initial={{ strokeDashoffset: C }}
              animate={{ strokeDashoffset: C * (1 - pct) }}
              transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
            />
          </svg>
          <span className="absolute inset-0 grid place-content-center text-center leading-none">
            <span className="text-xl font-semibold tabular-nums">{week.length}</span>
            <span className="text-[11px] text-muted-foreground">of {WEEKLY_GOAL}</span>
          </span>
        </div>
        <div className="text-sm">
          <p className="text-muted-foreground">Sessions this week</p>
          <p className="mt-0.5">
            <span className="font-medium tabular-nums">{mins}</span> active minutes
          </p>
        </div>
      </div>

      <div className="mt-auto pt-5">
        {latest ? (
          <div className="flex items-center gap-3 rounded-lg bg-muted/70 px-3 py-2.5 text-sm">
            <span aria-hidden>{ACTIVITY_META[latest.type]?.icon ?? "⚡"}</span>
            <span className="min-w-0 flex-1 truncate">{latest.workoutName ?? latest.type}</span>
            <span className="shrink-0 text-muted-foreground">
              {latest.durationMins} min · {shortDate(latest.date)}
            </span>
          </div>
        ) : (
          <button type="button" onClick={() => open("workout_form", {})} className={LINK_BUTTON}>
            Log a workout
          </button>
        )}
      </div>
    </Widget>
  );
}

/* -------------------------------- Journal -------------------------------- */

export function JournalWidget({ entry }: { entry: JournalEntry | null }) {
  const journal = useJournalModals();
  const mood = entry ? moodOf(entry.mood) : null;
  return (
    <Widget title="Journal" icon={<NotebookPen />} href="/journal" linkLabel="All entries">
      {entry && mood ? (
        <button
          type="button"
          onClick={() => journal.openPreview(entry)}
          className="-mx-2 flex flex-1 flex-col rounded-lg p-2 text-left transition-colors hover:bg-muted/60"
        >
          <span className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
            {shortDate(entry.date)}
            <span className={`rounded-md px-2 py-0.5 text-xs ${mood.chip}`}>
              {mood.emoji} {mood.label}
            </span>
          </span>
          <span className="mt-2 line-clamp-4 font-serif text-[15px] leading-relaxed text-foreground/90">{entry.content}</span>
        </button>
      ) : (
        <Empty>No entries yet. A few lines a day is enough.</Empty>
      )}
      <div className="mt-auto pt-4">
        <button type="button" onClick={() => journal.openForm({ date: today() })} className={LINK_BUTTON}>
          <NotebookPen className="size-3.5" /> Write today&apos;s entry
        </button>
      </div>
    </Widget>
  );
}

/* -------------------------------- Recipes -------------------------------- */

export function RecipesWidget({ recipes }: { recipes: Recipe[] }) {
  const { openPreview, openForm } = useRecipeModals();
  return (
    <Widget title="Recently saved recipes" icon={<UtensilsCrossed />} href="/recipes" linkLabel="Collection" className="lg:col-span-3">
      {recipes.length === 0 ? (
        <Empty
          action={
            <button type="button" onClick={() => openForm()} className={LINK_BUTTON}>
              Add a recipe
            </button>
          }
        >
          Your recipe collection is empty.
        </Empty>
      ) : (
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {recipes.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => openPreview(r)}
                className="group w-full overflow-hidden rounded-lg border border-border text-left transition hover:border-foreground/15"
              >
                <span className="block h-24 overflow-hidden">
                  <span className="block size-full transition-transform duration-500 group-hover:scale-105" style={cover(r)} />
                </span>
                <span className="block px-3 py-2.5">
                  <span className="block truncate text-sm font-medium">{r.title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {r.mealType} · {formatTime(r)}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Widget>
  );
}

/* -------------------------------- Lessons -------------------------------- */

export function LessonWidget({ lesson }: { lesson: Lesson | null }) {
  const { open } = useModal();
  const meta = lesson ? CATEGORY_META[lesson.category] : null;
  return (
    <Widget title="Latest lesson" icon={<BookOpen />} href="/lessons" linkLabel="All lessons">
      {lesson && meta ? (
        <button
          type="button"
          onClick={() => open("lesson_preview", { lesson })}
          className="-mx-2 flex flex-1 flex-col rounded-lg p-2 text-left transition-colors hover:bg-muted/60"
        >
          <span className="text-xs text-muted-foreground">
            {meta.icon} {lesson.category} · {shortDate(lesson.date)}
          </span>
          <span className="mt-1.5 text-[15px] font-medium leading-snug">{lesson.title}</span>
          {lesson.body && <span className="mt-1 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{lesson.body}</span>}
        </button>
      ) : (
        <Empty>Nothing recorded yet. What did today teach you?</Empty>
      )}
    </Widget>
  );
}
