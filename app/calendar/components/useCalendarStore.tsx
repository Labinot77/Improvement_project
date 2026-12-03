"use client";

import { createContext, useContext, useMemo, useOptimistic, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { syncFailed } from "@/lib/syncError";
import { keepScroll } from "@/lib/keepScroll";
import { itemsByDate } from "@/app/calendar/data/main";
import { moveActivity, moveEvent, moveTask, removeEvent } from "@/app/calendar/actions/main";
import { removeTask, setTaskCompleted } from "@/app/progress/actions/main";
import { toggleRoutineCheck } from "@/app/progress/actions/routine";
import { removeActivity } from "@/app/activity/actions/main";
import type { CalendarData, CalendarItem } from "@/types/calendar";

/*
 * Calendar state: the server data for the loaded range plus optimistic changes.
 * Every change shows at once; if the server call fails, useOptimistic drops it
 * (rollback) and an error toast offers Retry. Only the touched record changes,
 * so the grid isn't rebuilt from scratch.
 */

type Change =
  | { type: "moveTask"; id: string; to: string; time?: string | null }
  | { type: "toggleTask"; id: string; done: boolean }
  | { type: "deleteTask"; id: string }
  | { type: "toggleHabit"; id: string; date: string; done: boolean }
  | { type: "moveActivity"; id: string; to: string }
  | { type: "deleteActivity"; id: string }
  | { type: "moveEvent"; id: string; from: string; to: string; start?: string; end?: string | null }
  | { type: "deleteEvent"; id: string; date: string; scope: "one" | "all" };

function reduce(d: CalendarData, c: Change): CalendarData {
  switch (c.type) {
    case "moveTask":
      return { ...d, tasks: d.tasks.map((t) => (t.id === c.id ? { ...t, date: c.to, ...(c.time !== undefined ? { dueTime: c.time } : {}) } : t)) };
    case "toggleTask":
      return { ...d, tasks: d.tasks.map((t) => (t.id === c.id ? { ...t, completed: c.done } : t)) };
    case "deleteTask":
      return { ...d, tasks: d.tasks.filter((t) => t.id !== c.id) };
    case "toggleHabit": {
      const list = d.routine.checks[c.id] ?? [];
      const next = c.done ? [...new Set([...list, c.date])] : list.filter((x) => x !== c.date);
      return { ...d, routine: { ...d.routine, checks: { ...d.routine.checks, [c.id]: next } } };
    }
    case "moveActivity":
      return { ...d, activities: d.activities.map((a) => (a.id === c.id ? { ...a, date: c.to } : a)) };
    case "deleteActivity":
      return { ...d, activities: d.activities.filter((a) => a.id !== c.id) };
    case "moveEvent":
      return {
        ...d,
        events: d.events.flatMap((e) => {
          if (e.id !== c.id) return [e];
          const timing = c.start ? { startTime: c.start, endTime: c.end ?? null } : {};
          if (e.recurrence === "none") return [{ ...e, date: c.to, endDate: null, ...timing }];
          // Repeating: this occurrence leaves the series and becomes its own event
          return [
            { ...e, exceptions: [...e.exceptions, c.from] },
            { ...e, ...timing, id: `${e.id}~${c.to}`, date: c.to, endDate: null, recurrence: "none", recurrenceUntil: null, exceptions: [] },
          ];
        }),
      };
    case "deleteEvent":
      return {
        ...d,
        events: d.events.flatMap((e) => (e.id !== c.id ? [e] : c.scope === "all" || e.recurrence === "none" ? [] : [{ ...e, exceptions: [...e.exceptions, c.date] }])),
      };
  }
}

type Store = {
  data: CalendarData;
  byDate: Map<string, CalendarItem[]>;
  pending: boolean;
  moveItem: (item: CalendarItem, to: string, time?: { start: string; end: string | null }) => void;
  toggleTask: (id: string, done: boolean) => void;
  deleteTask: (id: string, title: string) => void;
  toggleHabit: (id: string, date: string, done: boolean) => void;
  deleteActivity: (id: string, title: string) => void;
  deleteEventOccurrence: (id: string, date: string, scope: "one" | "all", title: string) => void;
};

const Ctx = createContext<Store | null>(null);

export function useCalendar() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useCalendar must be used inside <CalendarProvider>");
  return s;
}

export function CalendarProvider({ data: server, children }: { data: CalendarData; children: ReactNode }) {
  const [data, apply] = useOptimistic(server, reduce);
  const [pending, startTransition] = useTransition();
  const byDate = useMemo(() => itemsByDate(data), [data]);

  // Apply now, persist, roll back + tell the user if it fails
  function run(change: Change, call: () => Promise<{ error?: string } | void>, what: string, success?: string) {
    startTransition(async () => {
      apply(change);
      try {
        const res = await keepScroll(call);
        if (res && res.error) syncFailed(what, () => run(change, call, what, success), new Error(res.error));
        else if (success) toast.success(success);
      } catch (err) {
        syncFailed(what, () => run(change, call, what, success), err);
      }
    });
  }

  const store: Store = {
    data,
    byDate,
    pending,
    moveItem(item, to, time) {
      if (item.date === to && !time) return;
      if (item.kind === "task" && !item.habit)
        run({ type: "moveTask", id: item.id, to, time: time?.start }, () => moveTask(item.id, to, time ? time.start : undefined), "move the task");
      else if (item.kind === "activity") run({ type: "moveActivity", id: item.id, to }, () => moveActivity(item.id, to), "move the workout");
      else if (item.kind === "event")
        run({ type: "moveEvent", id: item.id, from: item.date, to, start: time?.start, end: time?.end }, () => moveEvent(item.id, item.date, to, time), "move the event");
    },
    toggleTask: (id, done) => run({ type: "toggleTask", id, done }, () => setTaskCompleted(id, done), done ? "complete the task" : "reopen the task"),
    deleteTask: (id, title) => run({ type: "deleteTask", id }, () => removeTask(id), "delete the task", `Deleted “${title}”`),
    toggleHabit: (id, date, done) => run({ type: "toggleHabit", id, date, done }, () => toggleRoutineCheck(id, date, done), done ? "tick it off" : "untick it"),
    deleteActivity: (id, title) => run({ type: "deleteActivity", id }, () => removeActivity(id), "delete the workout", `Deleted “${title}”`),
    deleteEventOccurrence: (id, date, scope, title) =>
      run({ type: "deleteEvent", id, date, scope }, () => removeEvent(id, scope, date), "delete the event", scope === "all" ? `Deleted “${title}”` : "Removed that day"),
  };

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
