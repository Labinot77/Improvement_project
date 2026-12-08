"use client";

import { useMemo, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bell, Pencil, Plus, Repeat, ShieldCheck } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { EXPAND } from "@/lib/motion";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { DatePicker } from "@/components/ui/date-picker";
import { createTask, editTask, type TaskInput } from "@/app/progress/actions/main";
import { FieldMessage, ModalBody, ModalButton, ModalField, ModalFooter, ModalHeader, modalField, modalSelect, modalSelectContent, modalTextarea, fieldInvalid, useAutoFocus } from "@/app/components/Modal";
import { NotificationPermissionHint } from "@/app/components/notifications/PermissionHint";
import { cn } from "@/lib/utils";
import { keepScroll } from "@/lib/keepScroll";
import { today } from "@/lib/mics/date";
import { capitalizeFirstLetter } from "@/lib/mics/helpers";
import { addDaysISO, describeRecurrence, nextOccurrence, weekdayOf, type Freq, type Recurrence } from "@/lib/recurrence";
import { CATEGORIES, DEFAULT_CATEGORY } from "@/constants/progress/template";
import { NON_NEGOTIABLE_COLOR } from "@/constants/progress/tasks";
import type { TaskReminder, TodoTask } from "@/types/Progress/progress";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Date for a new task (YYYY-MM-DD). Defaults to today. */
  date?: string;
  /** Edit this task (or this occurrence of a recurring task) instead of creating one */
  task?: TodoTask;
  /** Start time for a new task (e.g. the slot clicked in the calendar timeline) */
  start?: string;
  /** New task: start as a non-negotiable (e.g. added from the calendar's must-do list) */
  nonNegotiable?: boolean;
  /** New task: start with this repeat (e.g. weekly on the day it was added from) */
  repeat?: RepeatPreset;
  /** Recurring task: open on "All occurrences" instead of only this one */
  scope?: "occurrence" | "series";
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WEEKDAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const PRIORITIES = [
  { value: "0", label: "None" },
  { value: "3", label: "Low" },
  { value: "2", label: "Medium" },
  { value: "1", label: "High" },
];

type TimeMode = "allday" | "at" | "range";
const DURATIONS = [15, 30, 60, 90, 120];
const fmtDuration = (m: number) => (m < 60 ? `${m}m` : m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`);
const toMin = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const fromMin = (m: number) => `${String(Math.min(23, Math.floor(m / 60))).padStart(2, "0")}:${String(m >= 24 * 60 ? 59 : m % 60).padStart(2, "0")}`;

export type RepeatPreset = "none" | "daily" | "weekly" | "monthly" | "custom";

type ReminderChoice = "none" | "0" | "5" | "10" | "15" | "30" | "60" | "custom";
const REMINDER_OPTIONS: { value: ReminderChoice; label: string; needsTime?: boolean }[] = [
  { value: "none", label: "No reminder" },
  { value: "0", label: "At the start time", needsTime: true },
  { value: "5", label: "5 minutes before", needsTime: true },
  { value: "10", label: "10 minutes before", needsTime: true },
  { value: "15", label: "15 minutes before", needsTime: true },
  { value: "30", label: "30 minutes before", needsTime: true },
  { value: "60", label: "1 hour before", needsTime: true },
  { value: "custom", label: "Custom date and time…" },
];

/** New / edit task drawer, shared by To-do, the overview, the calendar and notifications. */
export function TaskModal({ onOpenChange, date, task, start: startAt, nonNegotiable: startNonNegotiable, repeat: startRepeat, scope: startScope }: Props) {
  const autoFocus = useAutoFocus();
  const editing = !!task;
  const recurring = !!task?.seriesId;
  const base = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : today();
  const rule = task?.recurrence ?? null;

  // Recurring: edit only this occurrence (default) or the whole series
  const [scope, setScope] = useState<"occurrence" | "series">(startScope ?? "occurrence");
  const seriesMode = recurring && scope === "series";

  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [category, setCategory] = useState<string>(task?.category ?? DEFAULT_CATEGORY);
  const [nonNegotiable, setNonNegotiable] = useState(task?.nonNegotiable ?? !!startNonNegotiable);
  const [due, setDue] = useState(task?.date ?? base);
  const [seriesStart, setSeriesStart] = useState(rule?.startDate ?? task?.date ?? base);
  const [endDate, setEndDate] = useState(task?.endDate ?? "");
  const [timeMode, setTimeMode] = useState<TimeMode>(task ? (task.allDay !== false ? "allday" : task.endTime ? "range" : "at") : startAt ? "range" : "allday");
  const [startTime, setStartTime] = useState(task?.startTime ?? startAt ?? "09:00");
  const [endTime, setEndTime] = useState(task?.endTime ?? (startAt ? fromMin(toMin(startAt) + 60) : "10:00"));
  const [priority, setPriority] = useState(String(task?.priority ?? 0));

  // Repeat
  const anchor = seriesMode ? seriesStart : due;
  const [repeat, setRepeat] = useState<RepeatPreset>(rule ? presetOf(rule) : (startRepeat ?? "none"));
  const [freq, setFreq] = useState<Freq>(rule?.freq ?? "weekly");
  const [interval, setInterval] = useState(String(rule?.interval ?? 1));
  const [weekdays, setWeekdays] = useState<number[]>(rule?.weekdays.length ? rule.weekdays : [weekdayOf(task?.date ?? base)]);
  const [monthDays, setMonthDays] = useState<number[]>(rule?.monthDays.length ? rule.monthDays : [+(task?.date ?? base).slice(8, 10)]);
  const [ends, setEnds] = useState<"never" | "on" | "after">(rule?.until ? "on" : rule?.count ? "after" : "never");
  const [until, setUntil] = useState(rule?.until ?? addDaysISO(base, 90));
  const [count, setCount] = useState(String(rule?.count ?? 10));

  // Reminder
  const r = task?.reminder ?? null;
  const [reminder, setReminder] = useState<ReminderChoice>(!r ? "none" : "offset" in r ? (["0", "5", "10", "15", "30", "60"].includes(String(r.offset)) ? (String(r.offset) as ReminderChoice) : "custom") : "custom");
  const [remindTime, setRemindTime] = useState(r && "time" in r ? r.time : "08:00");
  const [remindDaysBefore, setRemindDaysBefore] = useState(r && "time" in r ? r.daysBefore : 0);

  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [pending, startTransition] = useTransition();

  const timed = timeMode !== "allday";
  const occurrenceOnly = recurring && scope === "occurrence";
  const showRepeat = !occurrenceOnly;
  const repeating = showRepeat && repeat !== "none";

  const MAX_TITLE = 200;
  const titleError = !title.trim() ? "Give the task a name." : title.trim().length > MAX_TITLE ? `Keep it under ${MAX_TITLE} characters.` : null;
  const timeError = timed && !TIME.test(startTime) ? "Set a start time." : timeMode === "range" && (!TIME.test(endTime) || (!(endDate && endDate > due) && endTime <= startTime)) ? "The end time must be after the start time." : null;
  const endDateError = endDate && endDate < due ? "The end date can't be before the start date." : null;
  const repeatError =
    !repeating ? null
    : repeat === "custom" && (!/^\d+$/.test(interval) || +interval < 1 || +interval > 365) ? "Repeat every 1 to 365."
    : repeat === "custom" && freq === "weekly" && !weekdays.length ? "Pick at least one day."
    : repeat === "custom" && freq === "monthly" && !monthDays.length ? "Pick at least one day of the month."
    : ends === "on" && until < anchor ? "It can't end before it starts."
    : ends === "after" && (!/^\d+$/.test(count) || +count < 1 || +count > 1000) ? "Repeat 1 to 1000 times."
    : null;
  const reminderNeedsTime = reminder !== "none" && reminder !== "custom" && !timed;

  /** The rule as it will be saved */
  const recurrence: Recurrence | null = useMemo(() => {
    if (!repeating) return null;
    const f: Freq = repeat === "daily" ? "daily" : repeat === "weekly" ? "weekly" : repeat === "monthly" ? "monthly" : freq;
    return {
      freq: f,
      interval: repeat === "custom" ? Math.max(1, Math.min(365, +interval || 1)) : 1,
      weekdays: f === "weekly" ? (repeat === "weekly" ? [weekdayOf(anchor)] : weekdays) : [],
      monthDays: f === "monthly" ? (repeat === "monthly" ? [+anchor.slice(8, 10)] : monthDays) : [],
      startDate: anchor,
      until: ends === "on" ? until : null,
      count: ends === "after" ? +count || null : null,
    };
  }, [repeating, repeat, freq, interval, weekdays, monthDays, anchor, ends, until, count]);
  const next = recurrence ? nextOccurrence(recurrence, today()) : null;

  function buildReminder(): TaskReminder | null {
    if (reminder === "none") return null;
    if (reminder === "custom") return { time: remindTime, daysBefore: remindDaysBefore };
    return timed ? { offset: Number(reminder) } : null;
  }

  function save() {
    setTouched(true);
    if (titleError || timeError || endDateError || repeatError || reminderNeedsTime || pending) return;
    setError(null);
    const input: TaskInput = {
      date: due,
      title: capitalizeFirstLetter(title.trim()),
      description,
      category,
      priority: Number(priority) || null,
      allDay: !timed,
      startTime: timed ? startTime : null,
      endTime: timeMode === "range" ? endTime : null,
      endDate: !repeating && endDate && endDate > due ? endDate : null,
      nonNegotiable,
      reminder: buildReminder(),
      recurrence: recurrence ? { ...recurrence, startDate: anchor } : null,
    };
    startTransition(async () => {
      const res = await keepScroll(() => (task ? editTask(task.id, input, recurring ? scope : "task") : createTask(input))).catch(() => ({ error: "Couldn't reach the server. Your changes are still here, so try again." }));
      if (res?.error) return setError(res.error);
      // Reminders may have changed: the notification centre re-checks what's coming up
      window.dispatchEvent(new Event("tasks-changed"));
      onOpenChange(false);
    });
  }

  return (
    <>
      <ModalHeader
        icon={editing ? <Pencil /> : <Plus />}
        color={nonNegotiable ? NON_NEGOTIABLE_COLOR : "var(--primary)"}
        title={editing ? (recurring ? "Edit recurring task" : "Edit task") : "New task"}
        subtitle={editing ? (recurring ? describeRecurrence(rule!) : "Changes show everywhere the task appears.") : "Add the details now. You can always refine them later."}
      />

      <ModalBody>
        {recurring && (
          <div role="radiogroup" aria-label="What to change" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
            {(["occurrence", "series"] as const).map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={scope === s}
                onClick={() => setScope(s)}
                className={cn("h-9 rounded-lg text-sm transition-colors", scope === s ? "bg-card font-medium shadow-xs" : "text-muted-foreground hover:text-foreground")}
              >
                {s === "occurrence" ? `Only ${shortDate(task!.date)}` : "All occurrences"}
              </button>
            ))}
          </div>
        )}

        <ModalField label="Task" htmlFor="task-title" error={touched ? titleError : null}>
          <input
            id="task-title"
            autoFocus={autoFocus && !editing}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => title && setTouched(true)}
            onKeyDown={(e) => e.key === "Enter" && save()}
            placeholder="What needs doing?"
            aria-invalid={touched && !!titleError}
            className={cn(modalField, touched && titleError && fieldInvalid)}
            enterKeyHint="done"
          />
        </ModalField>

        <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-border px-3 py-2.5 text-sm" style={nonNegotiable ? { borderColor: `color-mix(in oklab, ${NON_NEGOTIABLE_COLOR} 45%, transparent)`, background: `color-mix(in oklab, ${NON_NEGOTIABLE_COLOR} 7%, transparent)` } : undefined}>
          <ShieldCheck className="size-4 shrink-0" style={{ color: nonNegotiable ? NON_NEGOTIABLE_COLOR : "var(--muted-foreground)" }} />
          <span className="min-w-0 flex-1">
            <span className="block font-medium">Non-negotiable</span>
            <span className="block text-xs text-muted-foreground">A must-do. Marked and listed first; otherwise a normal task.</span>
          </span>
          <Switch checked={nonNegotiable} onCheckedChange={setNonNegotiable} aria-label="Non-negotiable" />
        </label>

        <ModalField label={<>Description <span className="text-muted-foreground/75">(optional)</span></>} htmlFor="task-description">
          <textarea id="task-description" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="Add any notes or context…" className={modalTextarea} />
        </ModalField>

        {/* When */}
        <div className="space-y-4 rounded-lg border border-border p-3 sm:p-4">
          <div className="grid grid-cols-2 gap-4">
            {seriesMode ? (
              <ModalField label="Starts">
                <DatePicker value={seriesStart} onChange={setSeriesStart} aria-label="First occurrence" />
              </ModalField>
            ) : (
              <ModalField label={repeating ? "Starts" : "Date"}>
                <DatePicker value={due} onChange={setDue} aria-label="Date" />
              </ModalField>
            )}
            {!repeating && !recurring ? (
              <ModalField label={<>Ends <span className="text-muted-foreground/75">(optional)</span></>} error={endDateError}>
                <DatePicker value={endDate || due} min={due} onChange={(d) => setEndDate(d === due ? "" : d)} aria-label="End date" />
              </ModalField>
            ) : (
              <div />
            )}
          </div>

          <div>
            <span className="mb-2 block text-sm font-medium">Time</span>
            <ToggleGroup type="single" value={timeMode} onValueChange={(v) => v && setTimeMode(v as TimeMode)} className="flex w-full gap-1.5" spacing={2} aria-label="Time">
              {(
                [
                  ["allday", "All day"],
                  ["at", "At a time"],
                  ["range", "Start – end"],
                ] as const
              ).map(([v, label]) => (
                <ToggleGroupItem key={v} value={v} className="h-9 flex-1 rounded-lg border border-border px-1 text-xs text-muted-foreground hover:bg-muted data-[state=on]:border-primary/60 data-[state=on]:bg-primary/12 data-[state=on]:text-foreground">
                  {label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <AnimatePresence initial={false}>
            {timed && (
              <motion.div {...EXPAND} className="overflow-hidden">
                <div className="grid grid-cols-2 gap-4">
                  <ModalField label="Start" htmlFor="task-start">
                    <input id="task-start" type="time" step={300} value={startTime} onChange={(e) => setStartTime(e.target.value)} aria-invalid={!!timeError} className={cn(modalField, timeError && fieldInvalid)} />
                  </ModalField>
                  {timeMode === "range" ? (
                    <ModalField label="End" htmlFor="task-end">
                      <input id="task-end" type="time" step={300} value={endTime} onChange={(e) => setEndTime(e.target.value)} aria-invalid={!!timeError} className={cn(modalField, timeError && fieldInvalid)} />
                    </ModalField>
                  ) : (
                    <div />
                  )}
                </div>
                {timeMode === "range" && TIME.test(startTime) && (
                  <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Duration">
                    {DURATIONS.map((m) => {
                      const end = fromMin(toMin(startTime) + m);
                      return (
                        <button key={m} type="button" onClick={() => setEndTime(end)} aria-pressed={endTime === end} className={cn(CHIP, endTime === end && CHIP_ON)}>
                          {fmtDuration(m)}
                        </button>
                      );
                    })}
                  </div>
                )}
                <FieldMessage error={timeError} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Repeat */}
        {showRepeat ? (
          <div className="space-y-3 rounded-lg border border-border p-3 sm:p-4">
            <ModalField label={<span className="inline-flex items-center gap-1.5"><Repeat className="size-3.5" /> Repeat</span>} htmlFor="task-repeat">
              <Select value={repeat} onValueChange={(v) => setRepeat(v as RepeatPreset)}>
                <SelectTrigger id="task-repeat" className={modalSelect}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className={modalSelectContent}>
                  <SelectItem value="none">{seriesMode ? `Stop repeating after ${shortDate(task!.date)}` : "Does not repeat"}</SelectItem>
                  <SelectItem value="daily">Every day</SelectItem>
                  <SelectItem value="weekly">Every week on {WEEKDAY_NAMES[weekdayOf(anchor)]}</SelectItem>
                  <SelectItem value="monthly">Every month on the {ordinal(+anchor.slice(8, 10))}</SelectItem>
                  <SelectItem value="custom">Custom…</SelectItem>
                </SelectContent>
              </Select>
            </ModalField>

            <AnimatePresence initial={false}>
              {repeat === "custom" && (
                <motion.div {...EXPAND} className="space-y-3 overflow-hidden">
                  <div className="flex items-center gap-2 text-sm">
                    <span>Every</span>
                    <input type="number" inputMode="numeric" min={1} max={365} value={interval} onChange={(e) => setInterval(e.target.value)} aria-label="Repeat every" className={cn(modalField, "w-20 text-center")} />
                    <Select value={freq} onValueChange={(v) => setFreq(v as Freq)}>
                      <SelectTrigger className={cn(modalSelect, "flex-1")} aria-label="Unit">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className={modalSelectContent}>
                        <SelectItem value="daily">{+interval === 1 ? "day" : "days"}</SelectItem>
                        <SelectItem value="weekly">{+interval === 1 ? "week" : "weeks"}</SelectItem>
                        <SelectItem value="monthly">{+interval === 1 ? "month" : "months"}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {freq === "weekly" && (
                    <div className="flex gap-1" role="group" aria-label="On these days">
                      {WEEKDAYS.map((w, i) => {
                        const on = weekdays.includes(i);
                        return (
                          <button key={w} type="button" aria-pressed={on} aria-label={WEEKDAY_NAMES[i]} onClick={() => setWeekdays((xs) => (on ? xs.filter((x) => x !== i) : [...xs, i].sort()))} className={cn(CHIP, "h-9 flex-1 px-0", on && CHIP_ON)}>
                            {w.slice(0, 2)}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {freq === "weekly" && (
                    <div className="flex flex-wrap gap-1.5">
                      <button type="button" className={CHIP} onClick={() => setWeekdays([0, 1, 2, 3, 4])}>Weekdays</button>
                      <button type="button" className={CHIP} onClick={() => setWeekdays([5, 6])}>Weekends</button>
                      <button type="button" className={CHIP} onClick={() => setWeekdays([0, 2, 4])}>Mon, Wed, Fri</button>
                    </div>
                  )}
                  {freq === "monthly" && (
                    <div>
                      <span className="mb-1.5 block text-xs text-muted-foreground">On these days of the month (29–31 use the last day in shorter months)</span>
                      <div className="grid grid-cols-7 gap-1" role="group" aria-label="Days of the month">
                        {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => {
                          const on = monthDays.includes(d);
                          return (
                            <button key={d} type="button" aria-pressed={on} onClick={() => setMonthDays((xs) => (on ? xs.filter((x) => x !== d) : [...xs, d].sort((a, b) => a - b)))} className={cn(CHIP, "h-8 px-0 tabular-nums", on && CHIP_ON)}>
                              {d}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {repeating && (
              <div className="space-y-2">
                <span className="block text-sm font-medium">Ends</span>
                <ToggleGroup type="single" value={ends} onValueChange={(v) => v && setEnds(v as typeof ends)} className="flex w-full gap-1.5" spacing={2} aria-label="Ends">
                  {(
                    [
                      ["never", "Never"],
                      ["on", "On a date"],
                      ["after", "After"],
                    ] as const
                  ).map(([v, label]) => (
                    <ToggleGroupItem key={v} value={v} className="h-9 flex-1 rounded-lg border border-border px-1 text-xs text-muted-foreground hover:bg-muted data-[state=on]:border-primary/60 data-[state=on]:bg-primary/12 data-[state=on]:text-foreground">
                      {label}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
                {ends === "on" && <DatePicker value={until} min={anchor} onChange={setUntil} aria-label="Last date" />}
                {ends === "after" && (
                  <div className="flex items-center gap-2 text-sm">
                    <input type="number" inputMode="numeric" min={1} max={1000} value={count} onChange={(e) => setCount(e.target.value)} aria-label="Number of times" className={cn(modalField, "w-24 text-center")} />
                    <span>times</span>
                  </div>
                )}
              </div>
            )}
            {recurrence && (
              <p className="text-xs text-muted-foreground">
                {describeRecurrence(recurrence)}
                {next ? ` · next ${shortDate(next)}` : " · no more dates"}
              </p>
            )}
            <FieldMessage error={touched ? repeatError : null} />
          </div>
        ) : (
          <p className="flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
            <Repeat className="size-3.5 shrink-0" />
            Part of “{describeRecurrence(rule!)}”. Changes here apply to {shortDate(task!.date)} only.
          </p>
        )}

        {/* Reminder */}
        <div className="space-y-3 rounded-lg border border-border p-3 sm:p-4">
          <ModalField label={<span className="inline-flex items-center gap-1.5"><Bell className="size-3.5" /> Reminder</span>} htmlFor="task-reminder" error={touched && reminderNeedsTime ? "Set a time above, or choose a custom reminder time." : null}>
            <Select value={reminder} onValueChange={(v) => setReminder(v as ReminderChoice)}>
              <SelectTrigger id="task-reminder" className={modalSelect}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={modalSelectContent}>
                {REMINDER_OPTIONS.filter((o) => timed || !o.needsTime || o.value === reminder).map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.value === "custom" && !timed ? "At a time of day…" : o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </ModalField>
          <AnimatePresence initial={false}>
            {reminder === "custom" && (
              <motion.div {...EXPAND} className="overflow-hidden">
                <div className="grid grid-cols-2 gap-4">
                  {repeating || recurring ? (
                    <ModalField label="Day" htmlFor="remind-days">
                      <Select value={String(remindDaysBefore)} onValueChange={(v) => setRemindDaysBefore(+v)}>
                        <SelectTrigger id="remind-days" className={modalSelect}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className={modalSelectContent}>
                          {[0, 1, 2, 3, 7].map((d) => (
                            <SelectItem key={d} value={String(d)}>
                              {d === 0 ? "On the day" : d === 1 ? "The day before" : `${d} days before`}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </ModalField>
                  ) : (
                    <ModalField label="Date">
                      <DatePicker value={addDaysISO(due, -remindDaysBefore)} max={due} onChange={(d) => setRemindDaysBefore(Math.max(0, Math.round((Date.parse(due) - Date.parse(d)) / 86_400_000)))} aria-label="Reminder date" />
                    </ModalField>
                  )}
                  <ModalField label="Time" htmlFor="remind-time">
                    <input id="remind-time" type="time" step={300} value={remindTime} onChange={(e) => setRemindTime(e.target.value)} className={modalField} />
                  </ModalField>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          {reminder !== "none" && <NotificationPermissionHint />}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <ModalField label="Category" htmlFor="task-category">
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger id="task-category" className={modalSelect}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={modalSelectContent}>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </ModalField>
          <div>
            <span className="mb-2 block text-sm font-medium">Priority</span>
            <ToggleGroup type="single" value={priority} onValueChange={(v) => v && setPriority(v)} className="flex w-full gap-1.5" spacing={2} aria-label="Priority">
              {PRIORITIES.map((p) => (
                <ToggleGroupItem key={p.value} value={p.value} className="h-10 flex-1 rounded-lg border border-border px-1 text-xs text-muted-foreground hover:bg-muted data-[state=on]:border-primary/60 data-[state=on]:bg-primary/12 data-[state=on]:text-foreground">
                  {p.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        </div>
      </ModalBody>

      <ModalFooter cancel error={error}>
        <ModalButton onClick={save} loading={pending}>
          {pending ? "Saving…" : editing ? (recurring ? (scope === "series" ? "Save all" : "Save this one") : "Save changes") : "Save task"}
        </ModalButton>
      </ModalFooter>
    </>
  );
}

const CHIP = "h-7 rounded-full border border-border px-2.5 text-xs text-muted-foreground transition-colors hover:bg-muted";
const CHIP_ON = "border-primary/60 bg-primary/12 font-medium text-foreground hover:bg-primary/15";

const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
const shortDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

/** The preset a saved rule corresponds to (anything else is "custom") */
function presetOf(r: Recurrence): RepeatPreset {
  if (r.interval === 1) {
    if (r.freq === "daily" && !r.weekdays.length) return "daily";
    if (r.freq === "weekly" && r.weekdays.length === 1 && r.weekdays[0] === weekdayOf(r.startDate)) return "weekly";
    if (r.freq === "monthly" && r.monthDays.length === 1 && r.monthDays[0] === +r.startDate.slice(8, 10)) return "monthly";
  }
  return "custom";
}
