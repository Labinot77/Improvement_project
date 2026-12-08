"use client";

import { AnimatePresence, motion } from "motion/react";
import { differenceInCalendarDays } from "date-fns";
import {
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Bell,
  Clock,
  Dumbbell,
  ListChecks,
  Moon,
  NotebookPen,
  Pencil,
  Repeat,
  ShieldCheck,
} from "lucide-react";
import { useDeleteTask } from "@/app/progress/components/List";
import { describeRecurrence } from "@/lib/recurrence";
import { TradesSection, fmtR } from "./TradesSection";
import { ICON_BTN, ROW, RowMenu, Section, Stat, Tag } from "./DaySection";
import { Modal, ModalBody, ModalHeader } from "@/app/components/Modal";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useModal } from "@/providers/Modalprovider";
import { useJournalModals } from "@/app/journal/components/useJournalModals";
import { KIND_META, OCCASION_META, PRIORITY_META } from "@/constants/calendar";
import { ACTIVITY_META, INTENSITY_META } from "@/constants/fitness";
import { TARGET_HOURS } from "@/constants/sleep/main";
import { formatDuration } from "@/app/sleep/data/main";
import { longDate, occasionNote, shift, toDate } from "@/app/calendar/data/main";
import { LIST_ITEM } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useCalendar } from "./useCalendarStore";
import { useCreate } from "./useCreate";

type Props = {
  date: string | null;
  today: string;
  onDate: (date: string) => void;
  onClose: () => void;
  onGoToDay: (date: string) => void;
};

// "09:00–10:00", "All day", or for a multi-day task "Until Fri 5 · 18:00"
function scheduleLabel(t: { allDay?: boolean; startTime?: string | null; endTime?: string | null; date: string; endDate?: string | null }, day: string) {
  const timed = t.allDay === false && t.startTime;
  const multi = t.endDate && t.endDate > t.date;
  const short = (d: string) => toDate(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric" });
  if (!multi) return timed ? (t.endTime ? `${t.startTime}–${t.endTime}` : `${t.startTime}`) : "All day";
  if (day === t.date) return `${timed ? `${t.startTime} → ` : ""}until ${short(t.endDate!)}${timed ? ` ${t.endTime}` : ""}`;
  return `Since ${short(t.date)} · until ${day === t.endDate ? (timed ? t.endTime : "today") : short(t.endDate!)}`;
}

function relative(date: string, today: string) {
  const n = differenceInCalendarDays(toDate(date), toDate(today));
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "Yesterday";
  return n > 0 ? `In ${n} days` : `${-n} days ago`;
}

/** Everything about one day, with actions that update the original sections. */
export function DayDrawer({ date, today, onDate, onClose, onGoToDay }: Props) {
  return (
    <Modal open={!!date} onOpenChange={(o) => !o && onClose()} size="lg">
      {date && <DayContent date={date} today={today} onDate={onDate} onGoToDay={onGoToDay} onClose={onClose} />}
    </Modal>
  );
}

function DayContent({ date, today, onDate, onGoToDay, onClose }: { date: string; today: string; onDate: (d: string) => void; onGoToDay: (d: string) => void; onClose: () => void }) {
  const store = useCalendar();
  const { data } = store;
  const { open } = useModal();
  const journal = useJournalModals();
  const create = useCreate();
  const confirmDelete = useDeleteTask();

  // Tasks on this day (multi-day ones included): non-negotiables first, then by time and priority
  const tasks = data.tasks
    .filter((t) => t.date === date || (!!t.endDate && t.date < date && t.endDate >= date))
    .sort(
      (a, b) =>
        Number(!b.nonNegotiable) - Number(!a.nonNegotiable) ||
        (a.allDay === false ? (a.startTime ?? "") : "").localeCompare(b.allDay === false ? (b.startTime ?? "") : "") ||
        (a.priority ?? 9) - (b.priority ?? 9),
    );
  const must = tasks.filter((t) => t.nonNegotiable);
  const occasions = (store.byDate.get(date) ?? []).filter((i) => i.kind === "occasion");
  const trades = (data.trading?.trades ?? []).filter((t) => t.date === date);
  const netR = trades.reduce((s, t) => s + t.resultR, 0);
  const activities = data.activities.filter((a) => a.date === date);
  const sleep = data.sleep.find((s) => s.date === date) ?? null;
  const entries = data.journal.filter((j) => j.date === date);
  const lessons = data.lessons.filter((l) => l.date === date);

  const doneCount = tasks.filter((t) => t.completed).length;
  const mustDone = must.filter((t) => t.completed).length;
  const weekday = toDate(date).toLocaleDateString("en-GB", { weekday: "long" });
  const activeMins = activities.reduce((s, a) => s + a.durationMins, 0);

  return (
    <>
      <ModalHeader
        icon={<CalendarDays />}
        color="var(--primary)"
        eyebrow={relative(date, today)}
        title={longDate(date)}
        subtitle={[
          tasks.length ? `${doneCount} of ${tasks.length} tasks done` : "No tasks",
          must.length ? `must-dos ${mustDone}/${must.length}` : null,
          trades.length ? `${trades.length} trade${trades.length > 1 ? "s" : ""} ${fmtR(netR)}` : null,
          activities.length ? `${activities.length} workout${activities.length > 1 ? "s" : ""}` : null,
          sleep ? `slept ${formatDuration(sleep.durationHours)}` : null,
        ]
          .filter(Boolean)
          .join(" · ")}
      />

      <ModalBody className="space-y-4">
        {/* Day navigation */}
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => onDate(shift(date, -1))} className={ICON_BTN} aria-label="Previous day" data-touch>
            <ChevronLeft className="size-4" />
          </button>
          <button type="button" onClick={() => onDate(shift(date, 1))} className={ICON_BTN} aria-label="Next day" data-touch>
            <ChevronRight className="size-4" />
          </button>
          {date !== today && (
            <button type="button" onClick={() => onDate(today)} className="h-8 rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
              Today
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onClose();
              onGoToDay(date);
            }}
            className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <Clock className="size-3.5" /> Day view
          </button>
        </div>

        {/* 1. Daily overview */}
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          <Stat label="Must-do" value={must.length ? `${mustDone}/${must.length}` : "—"} color={KIND_META.habit.color} />
          <Stat label="Tasks" value={tasks.length ? `${doneCount}/${tasks.length}` : "—"} color={KIND_META.task.color} />
          <Stat label="Trades" value={trades.length ? fmtR(netR) : "—"} color={KIND_META.trade.color} />
          <Stat label="Active" value={activeMins ? `${activeMins}m` : "—"} color={KIND_META.activity.color} />
          <Stat label="Sleep" value={sleep ? formatDuration(sleep.durationHours) : "—"} color={KIND_META.sleep.color} />
          <Stat label="Notes" value={entries.length + lessons.length || "—"} color={KIND_META.journal.color} />
        </div>

        {/* Birthdays & occasions on this date */}
        {occasions.length > 0 && (
          <ul className="space-y-1.5">
            {occasions.map((o) => {
              const occ = data.occasions.find((x) => x.id === o.id);
              return (
                <li key={o.key}>
                  <button
                    type="button"
                    onClick={() => occ && open("occasion_form", { occasion: occ })}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-[filter] hover:brightness-105"
                    style={{ background: `color-mix(in oklab, ${KIND_META.occasion.color} 15%, transparent)`, boxShadow: `inset 3px 0 0 ${KIND_META.occasion.color}` }}
                  >
                    <span className="text-xl" aria-hidden>
                      {OCCASION_META[o.occasion ?? "other"].icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{o.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {[OCCASION_META[o.occasion ?? "other"].label, occ && occasionNote(occ, toDate(date).getFullYear()), occ?.description].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <Pencil className="size-3.5 shrink-0 text-muted-foreground" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {/* 2. Tasks and non-negotiables: one list, must-dos first */}
        <Section
          kind="task"
          icon={<ListChecks />}
          title="Tasks"
          tag={must.length ? <Tag color={KIND_META.habit.color}>{`${mustDone}/${must.length} must-do`}</Tag> : undefined}
          count={tasks.length}
          addLabel="Task"
          onAdd={() => create.task(date)}
          empty="No tasks or non-negotiables"
          extraAction={
            <button
              type="button"
              onClick={() => open("progress_create", { date, nonNegotiable: true, repeat: "weekly" })}
              className={ICON_BTN}
              aria-label={`Add a non-negotiable every ${weekday}`}
              title={`Non-negotiable every ${weekday}`}
              data-touch
            >
              <ShieldCheck className="size-4" style={{ color: KIND_META.habit.color }} />
            </button>
          }
        >
          {must.length > 0 && (
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-foreground/[0.06] mx-2 mb-1.5">
              <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(mustDone / must.length) * 100}%`, background: KIND_META.habit.color }} />
            </div>
          )}
          <ul>
            <AnimatePresence initial={false}>
              {tasks.map((t) => {
                const color = t.nonNegotiable ? KIND_META.habit.color : undefined;
                return (
                  <motion.li key={`${t.id}|${t.date}`} layout {...LIST_ITEM}>
                    <div className={ROW}>
                      <Checkbox
                        checked={t.completed}
                        onCheckedChange={(v) => store.toggleTask(t.id, v === true)}
                        aria-label={`Mark “${t.title}” ${t.completed ? "not done" : "done"}`}
                        className="mt-0.5 data-[state=checked]:text-background"
                        style={color ? (t.completed ? { background: color, borderColor: color } : { borderColor: color }) : undefined}
                      />
                      <button type="button" onClick={() => open("progress_create", { task: t })} className="min-w-0 flex-1 text-left">
                        <span className={cn("flex items-center gap-1.5 text-sm font-medium", t.completed && "text-muted-foreground line-through")}>
                          <span className="truncate">{t.title}</span>
                          {t.nonNegotiable && <Tag color={KIND_META.habit.color}>Must do</Tag>}
                        </span>
                        {t.description && <span className="line-clamp-2 text-xs text-muted-foreground">{t.description}</span>}
                        <span className="mt-1 flex flex-wrap items-center gap-1.5 text-2xs text-muted-foreground">
                          {t.priority && (
                            <span className={cn("rounded px-1.5 py-px font-medium", t.priority === 1 ? "bg-destructive/12 text-destructive" : "bg-muted")}>{PRIORITY_META[t.priority].label}</span>
                          )}
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="size-3" /> {scheduleLabel(t, date)}
                          </span>
                          {t.recurrence && (
                            <span className="inline-flex items-center gap-1">
                              <Repeat className="size-3" /> {describeRecurrence(t.recurrence).replace(/, until.*|, \d+ times/, "")}
                            </span>
                          )}
                          {t.reminder && <Bell className="size-3" aria-label="Has a reminder" />}
                          <span>{t.category}</span>
                        </span>
                      </button>
                      <RowMenu
                        label={t.title}
                        onEdit={() => open("progress_create", { task: t })}
                        extra={
                          !t.completed ? (
                            <DropdownMenuItem onSelect={() => store.moveItem({ key: `task:${t.id}`, kind: "task", id: t.id, date, title: t.title, movable: true }, shift(date, 1))} className="gap-2.5 rounded-lg py-2">
                              <ChevronRight className="size-4 text-muted-foreground" /> Move to next day
                            </DropdownMenuItem>
                          ) : null
                        }
                        onDelete={() => confirmDelete(t, (task, scope) => store.deleteTask(task.id, scope))}
                      />
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        </Section>

        {/* 3. Trading activity (the active trading workspace only) */}
        <TradesSection date={date} trades={trades} />

        {/* C. Physical activity */}
        <Section kind="activity" icon={<Dumbbell />} title="Physical Activity" count={activities.length} addLabel="Workout" onAdd={() => create.workout(date)} empty="No workouts">
          <ul>
            <AnimatePresence initial={false}>
              {activities.map((a) => (
                <motion.li key={a.id} layout {...LIST_ITEM}>
                  <div className={ROW}>
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-base" aria-hidden>
                      {ACTIVITY_META[a.type]?.icon}
                    </span>
                    <button type="button" onClick={() => open("workout_form", { activity: a })} className="min-w-0 flex-1 text-left">
                      <span className="block text-sm font-medium">{a.workoutName ?? a.type}</span>
                      <span className="block text-xs text-muted-foreground">
                        {[a.type, `${a.durationMins} min`, a.distanceKm ? `${a.distanceKm} km` : null, INTENSITY_META[a.intensity].label].filter(Boolean).join(" · ")}
                      </span>
                      {a.notes && <span className="line-clamp-2 text-xs text-muted-foreground">{a.notes}</span>}
                    </button>
                    <RowMenu
                      label={a.workoutName ?? a.type}
                      onEdit={() => open("workout_form", { activity: a })}
                      onDelete={() =>
                        open("confirm", {
                          title: "Delete workout?",
                          description: `${a.workoutName ?? a.type} will be removed, with its sets.`,
                          confirmLabel: "Delete",
                          onConfirm: () => store.deleteActivity(a.id),
                        })
                      }
                    />
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </Section>

        {/* D. Sleep (the night that ended this morning) */}
        <Section kind="sleep" icon={<Moon />} title="Sleep" count={sleep ? 1 : 0} addLabel="Log night" onAdd={() => create.sleep(date)} empty="No sleep logged for the night before">
          {sleep && (
            <button type="button" onClick={() => open("sleep_form", { date, entry: sleep })} className={cn(ROW, "w-full text-left")}>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2">
                  <span className="text-lg font-semibold tabular-nums">{formatDuration(sleep.durationHours)}</span>
                  <span className={cn("rounded px-1.5 py-px text-2xs font-medium", sleep.durationHours >= TARGET_HOURS ? "bg-primary/12 text-brand" : "bg-muted text-muted-foreground")}>
                    {sleep.durationHours >= TARGET_HOURS ? "Restful" : sleep.durationHours >= TARGET_HOURS - 1 ? "Okay" : "Short"}
                  </span>
                </span>
                <span className="block text-xs tabular-nums text-muted-foreground">
                  Bed {sleep.bedtime} → up {sleep.wakeTime}
                </span>
                {sleep.notes && <span className="line-clamp-2 text-xs text-muted-foreground">{sleep.notes}</span>}
              </span>
              <Pencil className="mt-1 size-3.5 shrink-0 text-muted-foreground" />
            </button>
          )}
        </Section>

        {/* E. Journal */}
        <Section kind="journal" icon={<NotebookPen />} title="Journal" count={entries.length} addLabel="Write" onAdd={() => create.journal(date)} empty="Nothing written">
          <ul>
            {entries.map((j) => (
              <li key={j.id}>
                <button type="button" onClick={() => journal.openPreview(j)} className={cn(ROW, "w-full text-left")}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{j.prompt || "Journal entry"}</span>
                    <span className="line-clamp-2 text-xs text-muted-foreground">{j.content}</span>
                    <span className="mt-0.5 block text-2xs text-muted-foreground">
                      Mood: {j.mood} · written {new Date(j.createdAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </span>
                  <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        </Section>

        {/* F. Lessons */}
        <Section kind="lesson" icon={<BookOpen />} title="Lessons Learned" count={lessons.length} addLabel="Lesson" onAdd={() => create.lesson(date)} empty="No lessons recorded">
          <ul>
            {lessons.map((l) => (
              <li key={l.id}>
                <button type="button" onClick={() => open("lesson_preview", { lesson: l })} className={cn(ROW, "w-full text-left")}>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{l.title}</span>
                    {l.body && <span className="line-clamp-2 text-xs text-muted-foreground">{l.body}</span>}
                    <span className="mt-0.5 block text-2xs text-muted-foreground">
                      {l.category} · {l.impact} impact
                    </span>
                  </span>
                  <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        </Section>
      </ModalBody>
    </>
  );
}
