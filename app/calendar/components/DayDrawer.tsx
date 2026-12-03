"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { differenceInCalendarDays } from "date-fns";
import {
  BookOpen,
  CalendarDays,
  CalendarPlus,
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
  Trash2,
} from "lucide-react";
import { Modal, ModalBody, ModalHeader } from "@/app/components/Modal";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useModal } from "@/providers/Modalprovider";
import { useJournalModals } from "@/app/journal/components/useJournalModals";
import { KIND_META, PRIORITY_META } from "@/constants/calendar";
import { ACTIVITY_META, INTENSITY_META } from "@/constants/fitness";
import { TARGET_HOURS } from "@/constants/sleep/main";
import { formatDuration } from "@/app/sleep/data/main";
import { longDate, shift, toDate, weekdayOf } from "@/app/calendar/data/main";
import { EXPAND, LIST_ITEM } from "@/lib/motion";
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
  children,
}: {
  kind: CalendarKind;
  icon: ReactNode;
  title: string;
  count: number;
  addLabel: string;
  onAdd: () => void;
  empty: string;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(true);
  const color = KIND_META[kind].color;

  if (!count)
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

  const tasks = data.tasks.filter((t) => t.date === date).sort((a, b) => (a.dueTime ?? "99").localeCompare(b.dueTime ?? "99") || (a.priority ?? 9) - (b.priority ?? 9));
  const habits = data.routine.items.filter((r) => r.weekday === weekdayOf(date));
  const isHabitDone = (id: string) => (data.routine.checks[id] ?? []).includes(date);
  const activities = data.activities.filter((a) => a.date === date);
  const sleep = data.sleep.find((s) => s.date === date) ?? null;
  const entries = data.journal.filter((j) => j.date === date);
  const lessons = data.lessons.filter((l) => l.date === date);
  const events = (store.byDate.get(date) ?? []).filter((i) => i.kind === "event");
  const eventById = (id: string) => data.events.find((e) => e.id === id);

  const doneCount = tasks.filter((t) => t.completed).length + habits.filter((h) => isHabitDone(h.id)).length;
  const taskCount = tasks.length + habits.length;
  const activeMins = activities.reduce((s, a) => s + a.durationMins, 0);
  const habitsLocked = date > shift(today, 1); // ticks can't be set for days further ahead

  return (
    <>
      <ModalHeader
        icon={<CalendarDays />}
        color="var(--primary)"
        eyebrow={relative(date, today)}
        title={longDate(date)}
        subtitle={`${taskCount ? `${doneCount} of ${taskCount} done` : "No to-dos"}${activities.length ? ` · ${activities.length} workout${activities.length > 1 ? "s" : ""}` : ""}${sleep ? ` · slept ${formatDuration(sleep.durationHours)}` : ""}`}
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

        {/* A. Summary */}
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          <Stat label="To-dos" value={taskCount ? `${doneCount}/${taskCount}` : "—"} color={KIND_META.task.color} />
          <Stat label="Events" value={events.length || "—"} color={KIND_META.event.color} />
          <Stat label="Active" value={activeMins ? `${activeMins}m` : "—"} color={KIND_META.activity.color} />
          <Stat label="Sleep" value={sleep ? formatDuration(sleep.durationHours) : "—"} color={KIND_META.sleep.color} />
          <Stat label="Journal" value={entries.length || "—"} color={KIND_META.journal.color} />
          <Stat label="Lessons" value={lessons.length || "—"} color={KIND_META.lesson.color} />
        </div>

        {/* G. Events */}
        <Section kind="event" icon={<CalendarPlus />} title="Events" count={events.length} addLabel="Event" onAdd={() => create.event(date)} empty="No events">
          <ul>
            <AnimatePresence initial={false}>
              {events.map((it) => {
                const ev = eventById(it.id);
                const pending = it.id.includes("~");
                return (
                  <motion.li key={it.key} layout {...LIST_ITEM}>
                    <div className={ROW}>
                      <button
                        type="button"
                        disabled={!ev || pending}
                        onClick={() => ev && open("event_form", { event: ev, occurrence: date })}
                        className="flex min-w-0 flex-1 items-start gap-3 text-left disabled:opacity-60"
                      >
                        <span className="w-14 shrink-0 whitespace-pre-line pt-0.5 text-xs tabular-nums text-muted-foreground">{it.start ? `${it.start}${it.end ? `\n${it.end}` : ""}` : "All day"}</span>
                        <span className="min-w-0">
                          <span className="flex items-center gap-1.5 text-sm font-medium">
                            <span className="truncate">{it.title}</span>
                            {it.repeats && <Repeat className="size-3 shrink-0 text-muted-foreground" aria-label="Repeats" />}
                          </span>
                          {ev?.notes && <span className="line-clamp-2 text-xs text-muted-foreground">{ev.notes}</span>}
                        </span>
                      </button>
                      {ev && !pending && (
                        <RowMenu
                          label={it.title}
                          onEdit={() => open("event_form", { event: ev, occurrence: date })}
                          onDelete={() =>
                            open("confirm", {
                              title: ev.recurrence === "none" ? "Delete event?" : "Remove this day?",
                              description:
                                ev.recurrence === "none"
                                  ? `“${ev.title}” will be deleted.`
                                  : `Only ${longDate(date)} is removed from “${ev.title}”. Open the event to delete the whole series.`,
                              confirmLabel: ev.recurrence === "none" ? "Delete" : "Remove day",
                              onConfirm: () => store.deleteEventOccurrence(ev.id, date, ev.recurrence === "none" ? "all" : "one", ev.title),
                            })
                          }
                        />
                      )}
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        </Section>

        {/* B. To-do */}
        <Section kind="task" icon={<ListChecks />} title="To-do" count={taskCount} addLabel="Task" onAdd={() => create.task(date)} empty="No tasks for this day">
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
                        {t.dueTime && (
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="size-3" /> {t.dueTime}
                          </span>
                        )}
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
              {habits.map((h) => (
                <motion.li key={`habit:${h.id}`} layout {...LIST_ITEM}>
                  <div className={ROW}>
                    <Checkbox
                      checked={isHabitDone(h.id)}
                      disabled={habitsLocked}
                      onCheckedChange={(v) => store.toggleHabit(h.id, date, v === true)}
                      aria-label={`Mark “${h.title}” ${isHabitDone(h.id) ? "not done" : "done"}`}
                      className="mt-0.5"
                    />
                    <div className="min-w-0 flex-1">
                      <span className={cn("block text-sm font-medium", isHabitDone(h.id) && "text-muted-foreground line-through")}>{h.title}</span>
                      <span className="mt-0.5 inline-flex items-center gap-1 text-2xs text-muted-foreground">
                        <Repeat className="size-3" /> Weekly non-negotiable
                      </span>
                    </div>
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
