"use client";

import Link from "next/link";
import { startOfWeek } from "date-fns";
import { motion } from "framer-motion";
import {
  Activity as ActivityIcon,
  BedDouble,
  BookOpen,
  Dumbbell,
  Gauge,
  Info,
  Lightbulb,
  Moon,
  NotebookPen,
  Plus,
  Repeat,
  UtensilsCrossed,
} from "lucide-react";
import { useModal } from "@/providers/Modalprovider";
import { useJournalModals } from "@/app/journal/components/useJournalModals";
import { useRecipeModals } from "@/app/recipes/components/UseRecipeModal";
import { useRoutine } from "@/app/progress/hooks/useRoutine";
import { weekDates, weekdayOf } from "@/app/progress/data/routine";
import { formatDate, today } from "@/lib/mics/date";
import { formatDuration } from "@/app/sleep/data/main";
import { cover, formatCost, formatTime } from "@/app/recipes/data/main";
import { TARGET_HOURS } from "@/constants/sleep/main";
import { WEEKLY_GOAL, ACTIVITY_META } from "@/constants/fitness";
import { moodOf } from "@/constants/journal";
import { CATEGORY_META } from "@/app/lessons/constants/Main";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import type { SleepEntry } from "@/types/sleep";
import type { Activity } from "@/types/fitness";
import type { JournalEntry } from "@/types/journal";
import type { Recipe } from "@/types/Recipies/main";
import type { Lesson } from "@/types/lessons";
import type { RoutineChecks, RoutineItem } from "@/types/Routine/routine";
import { Empty, LINK_BUTTON, Widget } from "./Widget";

const shortDate = (date: string) =>
  date === today()
    ? "Today"
    : new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

/* Ring with an animated gradient stroke (accent-2 to brand) */
function Ring({ value, size = 80, children, id }: { value: number; size?: number; children: React.ReactNode; id: string }) {
  const R = 30;
  const C = 2 * Math.PI * R;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 72 72" className="size-full -rotate-90" aria-hidden>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--accent-2)" />
            <stop offset="100%" stopColor="var(--primary)" />
          </linearGradient>
        </defs>
        <circle cx="36" cy="36" r={R} fill="none" strokeWidth="6" className="stroke-chart-track" />
        <motion.circle
          cx="36"
          cy="36"
          r={R}
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          stroke={`url(#${id})`}
          strokeDasharray={C}
          initial={{ strokeDashoffset: C }}
          animate={{ strokeDashoffset: C * (1 - Math.min(1, Math.max(0, value))) }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <span className="absolute inset-0 grid place-content-center text-center leading-none">{children}</span>
    </div>
  );
}

/* ------------------------------- Day score ------------------------------- */

export function ScoreWidget({ score, weekAvg, className }: { score: number | null; weekAvg: number | null; className?: string }) {
  const trend = score !== null && weekAvg !== null ? score - weekAvg : null;
  return (
    <Widget
      title="Day score"
      icon={<Gauge />}
      href="#insights"
      linkLabel="Insights"
      className={className}
      meta={
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" aria-label="How the score works" className="text-muted-foreground hover:text-foreground">
              <Info className="size-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent className="max-w-56">Tasks 40%, sleep 30%, movement 20% and learning 10%, over the areas you logged today.</TooltipContent>
        </Tooltip>
      }
    >
      <div className="flex flex-1 items-center gap-5">
        <Ring value={(score ?? 0) / 100} id="score-ring">
          <span className="text-2xl font-semibold tabular-nums">{score ?? "—"}</span>
        </Ring>
        <div className="space-y-1.5 text-sm">
          <p className="text-muted-foreground">7-day average</p>
          <p className="text-lg font-medium tabular-nums">{weekAvg ?? "—"}</p>
          {trend !== null && (
            <Badge variant={trend >= 0 ? "success" : "secondary"}>
              {trend >= 0 ? "+" : ""}
              {trend} vs average
            </Badge>
          )}
        </div>
      </div>
    </Widget>
  );
}

/* --------------------------------- Sleep --------------------------------- */

export function SleepWidget({ entries, className }: { entries: SleepEntry[]; className?: string }) {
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
    <Widget
      title="Sleep"
      icon={<Moon />}
      href="/sleep"
      className={className}
      meta={last && <Badge variant={last.durationHours >= TARGET_HOURS ? "success" : "warning"}>{last.durationHours >= TARGET_HOURS ? "On target" : "Short"}</Badge>}
    >
      <div className="grid flex-1 gap-5 sm:grid-cols-[auto_1fr] sm:items-end">
        {last ? (
          <div>
            <p className="text-sm text-muted-foreground">Last night</p>
            <p className="mt-0.5 text-3xl font-semibold tabular-nums tracking-tight">{formatDuration(last.durationHours)}</p>
            <p className="text-sm text-muted-foreground">
              {last.bedtime} – {last.wakeTime}
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-2">
            <p className="text-sm text-muted-foreground">Last night isn&apos;t logged yet.</p>
            <button type="button" onClick={() => open("sleep_form", {})} className={LINK_BUTTON}>
              <BedDouble /> Log last night
            </button>
          </div>
        )}

        {/* 7-night trend with the target line */}
        <div>
          <div className="relative flex h-20 items-end gap-1.5">
            <span className="absolute inset-x-0 border-t border-dashed border-foreground/20" style={{ bottom: `${(TARGET_HOURS / MAX) * 100}%` }} />
            {week.map((w, i) => (
              <Tooltip key={w.date}>
                <TooltipTrigger asChild>
                  <div className="flex h-full flex-1 items-end">
                    <motion.div
                      className={`w-full rounded-[5px] ${
                        w.hours === null ? "bg-chart-track" : w.hours >= TARGET_HOURS ? "bg-gradient-progress" : "bg-primary/40"
                      }`}
                      initial={{ height: 0 }}
                      animate={{ height: `${Math.max(6, ((w.hours ?? 0.6) / MAX) * 100)}%` }}
                      transition={{ duration: 0.6, delay: i * 0.04, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  {shortDate(w.date)}: {w.hours ? formatDuration(w.hours) : "not logged"}
                </TooltipContent>
              </Tooltip>
            ))}
          </div>
          <div className="mt-1.5 flex gap-1.5 text-center text-[11px] text-muted-foreground">
            {week.map((w) => (
              <span key={w.date} className="flex-1">
                {w.label}
              </span>
            ))}
          </div>
        </div>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">{avg ? `Averaging ${formatDuration(avg)} over ${logged.length} nights` : "No nights logged this week"}</p>
    </Widget>
  );
}

/* ------------------------------- Activity -------------------------------- */

export function ActivityWidget({ activities, className }: { activities: Activity[]; className?: string }) {
  const { open } = useModal();
  const monday = formatDate(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const week = activities.filter((a) => a.date >= monday);
  const mins = week.reduce((s, a) => s + a.durationMins, 0);
  const latest = activities[0];

  return (
    <Widget
      title="Activity"
      icon={<ActivityIcon />}
      href="/activity"
      className={className}
      meta={week.length >= WEEKLY_GOAL && <Badge variant="success">Goal met</Badge>}
    >
      <div className="flex items-center gap-4">
        <Ring value={week.length / WEEKLY_GOAL} size={76} id="activity-ring">
          <span className="text-xl font-semibold tabular-nums">{week.length}</span>
          <span className="text-[11px] text-muted-foreground">of {WEEKLY_GOAL}</span>
        </Ring>
        <div className="text-sm">
          <p className="text-muted-foreground">Sessions this week</p>
          <p className="mt-0.5 text-lg font-medium tabular-nums">{mins} min</p>
        </div>
      </div>

      <div className="mt-auto pt-4">
        {latest ? (
          <div className="flex items-center gap-2.5 rounded-lg bg-muted px-3 py-2.5 text-sm">
            <span aria-hidden>{ACTIVITY_META[latest.type]?.icon ?? "⚡"}</span>
            <span className="min-w-0 flex-1 truncate">{latest.workoutName ?? latest.type}</span>
            <span className="shrink-0 text-xs text-muted-foreground">{shortDate(latest.date)}</span>
          </div>
        ) : (
          <button type="button" onClick={() => open("workout_form", {})} className={LINK_BUTTON}>
            <Dumbbell /> Log a workout
          </button>
        )}
      </div>
    </Widget>
  );
}

/* ---------------------------- Non-negotiables ---------------------------- */

export function RoutineWidget({ items, checks, className }: { items: RoutineItem[]; checks: RoutineChecks; className?: string }) {
  const routine = useRoutine({ items, checks });
  const todayISO = today();
  const todays = routine.items.filter((i) => i.weekday === weekdayOf(new Date()));
  const kept = todays.filter((i) => routine.isDone(i.id, todayISO)).length;

  // Week so far: everything due up to today
  const due = weekDates(0).flatMap((d) =>
    d.date <= todayISO ? routine.items.filter((i) => i.weekday === d.weekday).map((i) => ({ i, date: d.date })) : [],
  );
  const weekKept = due.filter(({ i, date }) => routine.isDone(i.id, date)).length;
  const weekPct = due.length ? Math.round((weekKept / due.length) * 100) : 0;

  return (
    <Widget
      title="Non-negotiables"
      icon={<Repeat />}
      href="/progress#routine-title"
      linkLabel="Week"
      className={className}
      meta={todays.length > 0 && <Badge variant={kept === todays.length ? "success" : "secondary"}>{kept}/{todays.length} today</Badge>}
    >
      {todays.length === 0 ? (
        <Empty
          icon={<Repeat />}
          action={
            <Link href="/progress#routine-title" className={LINK_BUTTON}>
              <Plus /> Set up your week
            </Link>
          }
        >
          Nothing set for today. Build a routine you keep every week.
        </Empty>
      ) : (
        <ul className="-mx-2 space-y-0.5">
          {todays.map((i) => {
            const done = routine.isDone(i.id, todayISO);
            return (
              <li key={i.id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-foreground/[0.04]">
                  <Checkbox checked={done} onCheckedChange={() => routine.toggle(i.id, todayISO, !done)} aria-label={i.title} />
                  <span className={`truncate text-[15px] transition-colors ${done ? "text-muted-foreground line-through" : ""}`}>{i.title}</span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
      {due.length > 0 && (
        <div className="mt-auto pt-4">
          <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
            <span>This week</span>
            <span className="tabular-nums">
              {weekKept}/{due.length} kept
            </span>
          </div>
          <Progress value={weekPct} aria-label="Non-negotiables kept this week" />
        </div>
      )}
    </Widget>
  );
}

/* -------------------------------- Journal -------------------------------- */

export function JournalWidget({ entry, className }: { entry: JournalEntry | null; className?: string }) {
  const journal = useJournalModals();
  const mood = entry ? moodOf(entry.mood) : null;
  const wroteToday = entry?.date === today();
  return (
    <Widget
      title="Journal"
      icon={<NotebookPen />}
      href="/journal"
      linkLabel="Entries"
      className={className}
      meta={mood && <span className={`rounded-md px-1.5 py-0.5 text-xs ${mood.chip}`}>{mood.emoji}</span>}
    >
      {entry ? (
        <button
          type="button"
          onClick={() => journal.openPreview(entry)}
          className="-mx-2 flex flex-1 flex-col rounded-lg p-2 text-left transition-colors hover:bg-foreground/[0.04]"
        >
          <span className="text-xs text-muted-foreground">{shortDate(entry.date)}</span>
          <span className="mt-1.5 line-clamp-4 font-serif text-[15px] leading-relaxed text-foreground/90">{entry.content}</span>
        </button>
      ) : (
        <Empty icon={<NotebookPen />}>No entries yet. A few lines a day is enough.</Empty>
      )}
      {!wroteToday && (
        <div className="mt-auto pt-3">
          <button type="button" onClick={() => journal.openForm({ date: today() })} className={LINK_BUTTON}>
            <Plus /> Write today&apos;s entry
          </button>
        </div>
      )}
    </Widget>
  );
}

/* -------------------------------- Recipes -------------------------------- */

export function RecipesWidget({ recipes, className }: { recipes: Recipe[]; className?: string }) {
  const { openPreview, openForm } = useRecipeModals();
  return (
    <Widget title="Recipes" icon={<UtensilsCrossed />} href="/recipes" linkLabel="Collection" className={className}>
      {recipes.length === 0 ? (
        <Empty
          icon={<UtensilsCrossed />}
          action={
            <button type="button" onClick={() => openForm()} className={LINK_BUTTON}>
              <Plus /> Add a recipe
            </button>
          }
        >
          Your recipe collection is empty.
        </Empty>
      ) : (
        <ul className="grid grid-cols-3 gap-2.5">
          {recipes.slice(0, 3).map((r) => (
            <li key={r.id}>
              <HoverCard>
                <HoverCardTrigger asChild>
                  <button
                    type="button"
                    onClick={() => openPreview(r)}
                    className="group w-full overflow-hidden rounded-lg border border-border bg-background/40 text-left transition hover:border-foreground/20"
                  >
                    <span className="block h-20 overflow-hidden">
                      <span className="block size-full transition-transform duration-500 group-hover:scale-105" style={cover(r)} />
                    </span>
                    <span className="block truncate px-2.5 py-2 text-sm font-medium">{r.title}</span>
                  </button>
                </HoverCardTrigger>
                <HoverCardContent className="w-60 text-sm">
                  <p className="font-medium">{r.title}</p>
                  <p className="mt-0.5 text-muted-foreground">
                    {r.mealType} · {formatTime(r)}
                    {formatCost(r) && ` · ${formatCost(r)}`}
                  </p>
                  {r.ingredients.length > 0 && (
                    <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{r.ingredients.map((i) => i.name).join(", ")}</p>
                  )}
                </HoverCardContent>
              </HoverCard>
            </li>
          ))}
        </ul>
      )}
    </Widget>
  );
}

/* -------------------------------- Lessons -------------------------------- */

export function LessonWidget({ lesson, className }: { lesson: Lesson | null; className?: string }) {
  const { open } = useModal();
  const meta = lesson ? CATEGORY_META[lesson.category] : null;
  return (
    <Widget title="Latest lesson" icon={<BookOpen />} href="/lessons" linkLabel="All" className={className}>
      {lesson && meta ? (
        <button
          type="button"
          onClick={() => open("lesson_preview", { lesson })}
          className="-mx-2 flex flex-1 flex-col items-start rounded-lg p-2 text-left transition-colors hover:bg-foreground/[0.04]"
        >
          <Badge variant="secondary">
            {meta.icon} {lesson.category}
          </Badge>
          <span className="mt-2 text-[15px] font-medium leading-snug">{lesson.title}</span>
          {lesson.body && <span className="mt-1 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{lesson.body}</span>}
          <span className="mt-auto pt-2 text-xs text-muted-foreground">{shortDate(lesson.date)}</span>
        </button>
      ) : (
        <Empty icon={<Lightbulb />}>Nothing recorded yet. What did today teach you?</Empty>
      )}
    </Widget>
  );
}
