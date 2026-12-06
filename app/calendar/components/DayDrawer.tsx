"use client";

import { useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { differenceInCalendarDays } from "date-fns";
import {
  BookOpen,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  ListChecks,
  Moon,
  MoreHorizontal,
  NotebookPen,
  Pencil,
  Plus,
  Repeat,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { toast } from "@/lib/toast";
import { addRoutineItem } from "@/app/progress/actions/routine";
import { Modal, ModalBody, ModalHeader } from "@/app/components/Modal";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useModal } from "@/providers/Modalprovider";
import { useJournalModals } from "@/app/journal/components/useJournalModals";
import { KIND_META, OCCASION_META, PRIORITY_META } from "@/constants/calendar";
import { ACTIVITY_META, INTENSITY_META } from "@/constants/fitness";
import { TARGET_HOURS } from "@/constants/sleep/main";
import { formatDuration } from "@/app/sleep/data/main";
import { longDate, occasionNote, shift, toDate, weekdayOf } from "@/app/calendar/data/main";
import { EXPAND, LIST_ITEM } from "@/lib/motion";
import { modalField, useAutoFocus } from "@/app/components/Modal";
import { cn } from "@/lib/utils";
import type { CalendarKind } from "@/types/calendar";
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
  const timed = t.allDay === false && t.startTime && t.endTime;
  const multi = t.endDate && t.endDate > t.date;
  const short = (d: string) => toDate(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric" });
  if (!multi) return timed ? `${t.startTime}–${t.endTime}` : "All day";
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

const ROW = "flex items-start gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/50";
const ICON_BTN = "grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";

/** A collapsible section. Empty sections are a single compact row with an add action. */
function Section({
  kind,
  icon,
  title,
  count,
  addLabel,
  onAdd,
  empty,
  tag,
  alwaysFull,
  children,
}: {
  kind: CalendarKind;
  icon: ReactNode;
  title: string;
  /** Small label next to the title ("Must do" / "Flexible") */
  tag?: ReactNode;
  /** Render the full card even when empty (e.g. while adding inline) */
  alwaysFull?: boolean;
  count: number;
  addLabel: string;
  onAdd: () => void;
  empty: string;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(true);
  const color = KIND_META[kind].color;

  if (!count && !alwaysFull)
    return (
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-border px-3 py-2">
        <span className="grid size-7 shrink-0 place-items-center rounded-lg [&_svg]:size-4" style={{ color, background: `color-mix(in oklab, ${color} 14%, transparent)` }}>
          {icon}
        </span>
        <span className="min-w-0 flex-1 text-sm text-muted-foreground">{empty}</span>
        <button type="button" onClick={onAdd} className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-brand transition-colors hover:bg-muted">
          <Plus className="size-3.5" /> {addLabel}
        </button>
      </div>
    );

  return (
    <section className="rounded-xl border border-border bg-card">
      <div className="flex items-center gap-2 px-3 py-2">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg [&_svg]:size-4" style={{ color, background: `color-mix(in oklab, ${color} 14%, transparent)` }}>
            {icon}
          </span>
          <span className="text-md font-semibold">{title}</span>
          {tag}
          <span className="text-sm tabular-nums text-muted-foreground">{count}</span>
          <ChevronDown className={cn("ml-auto size-4 text-muted-foreground transition-transform", !open && "-rotate-90")} />
        </button>
        <button type="button" onClick={onAdd} className={ICON_BTN} aria-label={addLabel} data-touch>
          <Plus className="size-4" />
        </button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div {...EXPAND} className="overflow-hidden">
            <div className="px-1.5 pb-2">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function Stat({ label, value, color }: { label: string; value: ReactNode; color: string }) {
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2.5">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className="size-1.5 rounded-full" style={{ background: color }} />
        {label}
      </p>
      <p className="mt-0.5 text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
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

  // Tasks on this day (including multi-day ones that cover it): all-day first, then by start time
  const tasks = data.tasks
    .filter((t) => t.date === date || (!!t.endDate && t.date < date && t.endDate >= date))
    .sort((a, b) => (a.allDay === false ? (a.startTime ?? "") : "") .localeCompare(b.allDay === false ? (b.startTime ?? "") : "") || (a.priority ?? 9) - (b.priority ?? 9));
  const habits = data.routine.items.filter((r) => r.weekday === weekdayOf(date)).sort((a, b) => a.position - b.position);
  const occasions = (store.byDate.get(date) ?? []).filter((i) => i.kind === "occasion");
  const isHabitDone = (id: string) => (data.routine.checks[id] ?? []).includes(date);
  const activities = data.activities.filter((a) => a.date === date);
  const sleep = data.sleep.find((s) => s.date === date) ?? null;
  const entries = data.journal.filter((j) => j.date === date);
  const lessons = data.lessons.filter((l) => l.date === date);

  const doneCount = tasks.filter((t) => t.completed).length;
  const taskCount = tasks.length;
  const habitsDone = habits.filter((h) => isHabitDone(h.id)).length;
  const weekday = toDate(date).toLocaleDateString("en-GB", { weekday: "long" });
  const activeMins = activities.reduce((s, a) => s + a.durationMins, 0);

  return (
    <>
      <ModalHeader
        icon={<CalendarDays />}
        color="var(--primary)"
        eyebrow={relative(date, today)}
        title={longDate(date)}
        subtitle={`${habits.length ? `Must-dos ${habitsDone}/${habits.length} · ` : ""}${taskCount ? `${doneCount} of ${taskCount} tasks done` : "No tasks"}${activities.length ? ` · ${activities.length} workout${activities.length > 1 ? "s" : ""}` : ""}${sleep ? ` · slept ${formatDuration(sleep.durationHours)}` : ""}`}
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

        {/* A. Summary */}
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          <Stat label="Must-do" value={habits.length ? `${habitsDone}/${habits.length}` : "—"} color={KIND_META.habit.color} />
          <Stat label="Tasks" value={taskCount ? `${doneCount}/${taskCount}` : "—"} color={KIND_META.task.color} />
          <Stat label="Active" value={activeMins ? `${activeMins}m` : "—"} color={KIND_META.activity.color} />
          <Stat label="Sleep" value={sleep ? formatDuration(sleep.durationHours) : "—"} color={KIND_META.sleep.color} />
          <Stat label="Journal" value={entries.length || "—"} color={KIND_META.journal.color} />
          <Stat label="Lessons" value={lessons.length || "—"} color={KIND_META.lesson.color} />
        </div>

        {/* B. Non-negotiables: the mandatory ones for this weekday */}
        <Habits date={date} today={today} weekday={weekday} habits={habits} isDone={isHabitDone} onToggle={(id, v) => store.toggleHabit(id, date, v)} />

        {/* C. Tasks (optional, one-off) */}
        <Section kind="task" icon={<ListChecks />} title="Tasks" tag={<Tag>Flexible</Tag>} count={taskCount} addLabel="Task" onAdd={() => create.task(date)} empty="No tasks for this day">
          <ul>
            <AnimatePresence initial={false}>
              {tasks.map((t) => (
                <motion.li key={t.id} layout {...LIST_ITEM}>
                  <div className={ROW}>
                    <Checkbox
                      checked={t.completed}
                      onCheckedChange={(v) => store.toggleTask(t.id, v === true)}
                      aria-label={`Mark “${t.title}” ${t.completed ? "not done" : "done"}`}
                      className="mt-0.5"
                    />
                    <button type="button" onClick={() => open("progress_create", { task: t })} className="min-w-0 flex-1 text-left">
                      <span className={cn("block text-sm font-medium", t.completed && "text-muted-foreground line-through")}>{t.title}</span>
                      {t.description && <span className="line-clamp-2 text-xs text-muted-foreground">{t.description}</span>}
                      <span className="mt-1 flex flex-wrap items-center gap-1.5 text-2xs text-muted-foreground">
                        {t.priority && (
                          <span className={cn("rounded px-1.5 py-px font-medium", t.priority === 1 ? "bg-destructive/12 text-destructive" : "bg-muted")}>{PRIORITY_META[t.priority].label}</span>
                        )}
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="size-3" /> {scheduleLabel(t, date)}
                        </span>
                        <span>{t.category}</span>
                      </span>
                    </button>
                    <RowMenu
                      label={t.title}
                      onEdit={() => open("progress_create", { task: t })}
                      extra={
                        date !== shift(today, 1) && !t.completed ? (
                          <DropdownMenuItem onSelect={() => store.moveItem({ key: `task:${t.id}`, kind: "task", id: t.id, date, title: t.title, movable: true }, shift(date, 1))} className="gap-2.5 rounded-lg py-2">
                            <ChevronRight className="size-4 text-muted-foreground" /> Move to next day
                          </DropdownMenuItem>
                        ) : null
                      }
                      onDelete={() =>
                        open("confirm", { title: "Delete task?", description: `“${t.title}” will be removed from your to-dos.`, confirmLabel: "Delete", onConfirm: () => store.deleteTask(t.id, t.title) })
                      }
                    />
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </Section>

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
                          onConfirm: () => store.deleteActivity(a.id, a.workoutName ?? a.type),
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

function RowMenu({ label, onEdit, onDelete, extra }: { label: string; onEdit: () => void; onDelete: () => void; extra?: ReactNode }) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button type="button" className={ICON_BTN} aria-label={`Actions for ${label}`} data-touch>
          <MoreHorizontal className="size-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44 rounded-xl border-border bg-popover p-1 shadow-pop">
        <DropdownMenuItem onSelect={onEdit} className="gap-2.5 rounded-lg py-2">
          <Pencil className="size-4 text-muted-foreground" /> Edit
        </DropdownMenuItem>
        {extra}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onDelete} variant="destructive" className="gap-2.5 rounded-lg py-2">
          <Trash2 className="size-4" /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Tag({ children, color }: { children: ReactNode; color?: string }) {
  return (
    <span
      className={cn("rounded-full px-1.5 py-px text-2xs font-medium", !color && "bg-muted text-muted-foreground")}
      style={color ? { background: `color-mix(in oklab, ${color} 18%, transparent)`, color } : undefined}
    >
      {children}
    </span>
  );
}

/**
 * The weekday's non-negotiables: the must-dos, with progress and ticks.
 * Ticks are the same records as on the To-do page (routine_checks), so they show there at once.
 * Ticking is allowed up to tomorrow, like everywhere else.
 */
function Habits({
  date,
  today,
  weekday,
  habits,
  isDone,
  onToggle,
}: {
  date: string;
  today: string;
  weekday: string;
  habits: { id: string; title: string }[];
  isDone: (id: string) => boolean;
  onToggle: (id: string, done: boolean) => void;
}) {
  const autoFocus = useAutoFocus();
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [saving, startSaving] = useTransition();
  const locked = date > shift(today, 1);
  const done = habits.filter((h) => isDone(h.id)).length;
  const color = KIND_META.habit.color;

  function add() {
    const t = title.trim();
    if (!t) return;
    startSaving(async () => {
      try {
        const res = await addRoutineItem(t, [weekdayOf(date)]);
        if (res?.error) return void toast.error(res.error);
        setTitle("");
        setAdding(false);
        toast.success(`Added to every ${weekday}`);
      } catch {
        toast.error("Couldn't add it. Try again.");
      }
    });
  }

  return (
    <Section
      kind="habit"
      icon={<ShieldCheck />}
      title="Non-negotiables"
      tag={<Tag color={color}>Must do</Tag>}
      count={habits.length}
      alwaysFull={adding}
      addLabel="Non-negotiable"
      onAdd={() => setAdding(true)}
      empty={`No non-negotiables on ${weekday}s`}
    >
      {habits.length > 0 && (
        <div className="px-2 pb-1.5 pt-0.5">
          <div className="flex items-center justify-between text-2xs text-muted-foreground">
            <span>{locked ? `Every ${weekday} · can be ticked from the day before` : `Every ${weekday}`}</span>
            <span className="tabular-nums">
              {done}/{habits.length} done
            </span>
          </div>
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-foreground/[0.06]">
            <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(done / habits.length) * 100}%`, background: color }} />
          </div>
        </div>
      )}
      <ul>
        <AnimatePresence initial={false}>
          {habits.map((h) => (
            <motion.li key={h.id} layout {...LIST_ITEM}>
              <label className={cn(ROW, locked ? "cursor-not-allowed" : "cursor-pointer")}>
                <Checkbox
                  checked={isDone(h.id)}
                  disabled={locked}
                  onCheckedChange={(v) => onToggle(h.id, v === true)}
                  aria-label={`Mark “${h.title}” ${isDone(h.id) ? "not done" : "done"}`}
                  className="mt-0.5 data-[state=checked]:text-background"
                  style={isDone(h.id) ? { background: color, borderColor: color } : undefined}
                />
                <span className="min-w-0 flex-1">
                  <span className={cn("block text-sm font-medium", isDone(h.id) && "text-muted-foreground line-through")}>{h.title}</span>
                  <span className="mt-0.5 inline-flex items-center gap-1 text-2xs text-muted-foreground">
                    <Repeat className="size-3" /> Weekly
                  </span>
                </span>
              </label>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <AnimatePresence initial={false}>
        {adding && (
          <motion.form
            {...EXPAND}
            className="overflow-hidden"
            onSubmit={(e) => {
              e.preventDefault();
              add();
            }}
          >
            <div className="flex items-center gap-2 px-2 pb-1 pt-1.5">
              <input
                autoFocus={autoFocus}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), setAdding(false))}
                maxLength={120}
                placeholder={`Must do every ${weekday}…`}
                aria-label="New non-negotiable"
                className={cn(modalField, "h-9")}
              />
              <button type="submit" disabled={saving || !title.trim()} className="h-9 shrink-0 rounded-lg px-3 text-sm font-medium text-background disabled:opacity-50" style={{ background: color }}>
                {saving ? "Adding…" : "Add"}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
      <Link href="/progress" className="mx-2 mt-1 inline-flex items-center gap-0.5 text-xs font-medium text-brand hover:underline">
        Manage in To-do <ChevronRight className="size-3.5" />
      </Link>
    </Section>
  );
}
