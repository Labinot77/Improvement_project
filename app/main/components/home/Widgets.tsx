"use client";

import Link from "next/link";
import { startOfWeek } from "date-fns";
import { motion } from "motion/react";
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
import { useQuickAdd } from "@/app/components/useQuickAdd";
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

// Quality from duration against the target (the schema stores times, not a rating)
function sleepQuality(hours: number) {
  const pct = Math.round(Math.min(1, hours / TARGET_HOURS) * 100);
  if (hours >= TARGET_HOURS) return { pct, label: "Restful", variant: "success" as const };
  if (hours >= TARGET_HOURS - 1) return { pct, label: "Okay", variant: "secondary" as const };
  return { pct, label: "Short", variant: "warning" as const };
}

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
  const onTarget = logged.filter((h) => h >= TARGET_HOURS).length;
  const quality = last ? sleepQuality(last.durationHours) : null;
  const MAX = 10;

  return (
    <Widget
      title="Sleep"
      icon={<Moon />}
      href="/sleep"
      className={className}
      meta={quality && <Badge variant={quality.variant}>{quality.label}</Badge>}
    >
      <div className="grid flex-1 gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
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
          <div className="relative flex h-24 items-end gap-1.5">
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
      {/* Quality: how close the last night came to the target, plus how many nights hit it */}
      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-3 text-sm">
        <div>
          <p className="text-xs text-muted-foreground">Quality</p>
          {quality ? (
            <div className="mt-1.5 flex items-center gap-2">
              <Progress value={quality.pct} className="h-1.5 flex-1" aria-label="Sleep quality" />
              <span className="text-xs tabular-nums text-muted-foreground">{quality.pct}%</span>
            </div>
          ) : (
            <p className="mt-0.5 text-muted-foreground">—</p>
          )}
        </div>
        <div>
          <p className="text-xs text-muted-foreground">This week</p>
          <p className="mt-0.5 tabular-nums">
            {avg ? `${formatDuration(avg)} avg · ${onTarget}/${logged.length} on target` : "No nights logged"}
          </p>
        </div>
      </div>
    </Widget>
  );
}

/* ------------------------------- Activity -------------------------------- */

export function ActivityWidget({ activities, className }: { activities: Activity[]; className?: string }) {
  const { open } = useModal();
  const monday = formatDate(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const week = activities.filter((a) => a.date >= monday);
  const mins = week.reduce((s, a) => s + a.durationMins, 0);
  const recent = activities.slice(0, 3);

  return (
    <Widget
      title="Activity"
      icon={<ActivityIcon />}
      href="/activity"
      className={className}
      meta={week.length >= WEEKLY_GOAL && <Badge variant="success">Goal met</Badge>}
    >
      <div className="flex items-center gap-4">
        <Ring value={week.length / WEEKLY_GOAL} size={72} id="activity-ring">
          <span className="text-xl font-semibold tabular-nums">{week.length}</span>
          <span className="text-[11px] text-muted-foreground">of {WEEKLY_GOAL}</span>
        </Ring>
        <div className="text-sm">
          <p className="text-muted-foreground">Sessions this week</p>
          <p className="mt-0.5 text-lg font-medium tabular-nums">{mins} min</p>
        </div>
      </div>

      <div className="mt-auto pt-4">
        {recent.length > 0 ? (
          <>
            <p className="mb-1.5 text-xs text-muted-foreground">Recent</p>
            <ul className="space-y-1">
              {recent.map((a) => (
                <li key={a.id} className="flex items-center gap-2.5 rounded-lg bg-muted px-2.5 py-2 text-sm">
                  <span aria-hidden>{ACTIVITY_META[a.type]?.icon ?? "⚡"}</span>
                  <span className="min-w-0 flex-1 truncate">{a.workoutName ?? a.type}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {a.durationMins}m · {shortDate(a.date)}
                  </span>
                </li>
              ))}
            </ul>
          </>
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
  const [featured, ...rest] = recipes;
  return (
    <Widget title="Recipes" icon={<UtensilsCrossed />} href="/recipes" linkLabel="Collection" className={className}>
      {!featured ? (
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
        <div className="grid flex-1 gap-3 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          {/* Featured: the newest recipe, big */}
          <motion.button
            type="button"
            onClick={() => openPreview(featured)}
            whileTap={{ scale: 0.985 }}
            className="group relative flex min-h-40 flex-col justify-end overflow-hidden rounded-lg text-left"
          >
            <span className="absolute inset-0 transition-transform duration-500 group-hover:scale-105" style={cover(featured)} />
            <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
            <span className="relative p-3.5 text-white">
              <span className="text-[11px] font-medium uppercase tracking-wider text-white/75">Featured</span>
              <span className="mt-0.5 block truncate text-base font-semibold">{featured.title}</span>
              <span className="text-xs text-white/80">
                {featured.mealType} · {formatTime(featured)}
              </span>
            </span>
          </motion.button>

          {/* Recent */}
          <ul className="flex flex-col gap-1.5">
            {rest.slice(0, 3).map((r) => (
              <li key={r.id}>
                <HoverCard>
                  <HoverCardTrigger asChild>
                    <button
                      type="button"
                      onClick={() => openPreview(r)}
                      className="flex w-full items-center gap-3 rounded-lg p-1.5 text-left transition-colors hover:bg-muted"
                    >
                      <span className="size-11 shrink-0 overflow-hidden rounded-md" style={cover(r)} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{r.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {r.mealType} · {formatTime(r)}
                        </span>
                      </span>
                    </button>
                  </HoverCardTrigger>
                  <HoverCardContent side="left" className="w-60 text-sm">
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
            {rest.length === 0 && <li className="p-1.5 text-sm text-muted-foreground">Add more recipes to see them here.</li>}
            <li className="mt-auto">
              <button type="button" onClick={() => openForm()} className={`${LINK_BUTTON} w-full justify-center`}>
                <Plus /> New recipe
              </button>
            </li>
          </ul>
        </div>
      )}
    </Widget>
  );
}

/* -------------------------------- Lessons -------------------------------- */

export function LessonWidget({ lessons, className }: { lessons: Lesson[]; className?: string }) {
  const { open } = useModal();
  const addLesson = useQuickAdd().find((a) => a.href === "/lessons");
  return (
    <Widget title="Lessons" icon={<BookOpen />} href="/lessons" linkLabel="All" className={className}>
      {lessons.length === 0 ? (
        <Empty
          icon={<Lightbulb />}
          action={
            <button type="button" onClick={addLesson?.run} className={LINK_BUTTON}>
              <Plus /> Add a lesson
            </button>
          }
        >
          Nothing recorded yet. What did today teach you?
        </Empty>
      ) : (
        <ul className="-mx-2 flex flex-col gap-0.5">
          {lessons.slice(0, 3).map((lesson) => {
            const meta = CATEGORY_META[lesson.category];
            return (
              <li key={lesson.id}>
                <button
                  type="button"
                  onClick={() => open("lesson_preview", { lesson })}
                  className="flex w-full flex-col items-start rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted"
                >
                  <span className="flex w-full items-center gap-2 text-xs text-muted-foreground">
                    <span aria-hidden>{meta?.icon}</span>
                    {lesson.category}
                    <span className="ml-auto tabular-nums">{shortDate(lesson.date)}</span>
                  </span>
                  <span className="mt-1 line-clamp-2 text-sm font-medium leading-snug">{lesson.title}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Widget>
  );
}
