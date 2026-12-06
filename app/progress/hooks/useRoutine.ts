"use client";

import { useOptimistic, useState, useTransition } from "react";
import { addRoutineItem, removeRoutineItem, reorderRoutine, toggleRoutineCheck } from "@/app/progress/actions/routine";
import { keepScroll } from "@/lib/keepScroll";
import type { RoutineChecks, RoutineItem } from "@/types/Routine/routine";
import { toast } from "@/lib/toast";
import { syncFailed } from "@/lib/syncError";

type State = { items: RoutineItem[]; checks: RoutineChecks };
type Action =
  | { type: "add"; title: string; weekdays: number[] }
  | { type: "remove"; id: string }
  | { type: "toggle"; id: string; date: string; done: boolean }
  | { type: "reorder"; weekday: number; ids: string[] };

function reduce(state: State, a: Action): State {
  if (a.type === "add") {
    const has = (d: number) => state.items.some((i) => i.weekday === d && i.title.toLowerCase() === a.title.toLowerCase());
    const added = a.weekdays.filter((d) => !has(d)).map((weekday) => ({ id: `temp-${weekday}-${a.title}`, weekday, title: a.title, position: 9999 }));
    return { ...state, items: [...state.items, ...added] };
  }
  if (a.type === "remove") return { ...state, items: state.items.filter((i) => i.id !== a.id) };
  if (a.type === "reorder") {
    const pos = new Map(a.ids.map((id, i) => [id, i]));
    const items = state.items.map((i) => (i.weekday === a.weekday && pos.has(i.id) ? { ...i, position: pos.get(i.id)! } : i));
    // Stable sort keeps other days as they were
    return { ...state, items: [...items].sort((x, y) => x.weekday - y.weekday || x.position - y.position) };
  }
  const dates = state.checks[a.id] ?? [];
  return {
    ...state,
    checks: { ...state.checks, [a.id]: a.done ? [...dates, a.date] : dates.filter((d) => d !== a.date) },
  };
}

// Routine items + checks with instant (optimistic) add / remove / tick
export function useRoutine(initial: State) {
  const [, startTransition] = useTransition();
  const [state, apply] = useOptimistic(initial, reduce);
  const [error, setError] = useState("");

  // Optimistic: shows the change at once; if the server says no, useOptimistic
  // rolls it back and the user is told (validation errors inline, failures as a toast with Retry)
  function run(action: Action, call: () => Promise<{ error?: string } | void>, what: string, done?: string) {
    setError("");
    startTransition(async () => {
      apply(action);
      try {
        const res = await keepScroll(call);
        if (res && res.error) setError(res.error);
        else if (done) toast.success(done);
      } catch (err) {
        syncFailed(what, () => run(action, call, what, done), err);
      }
    });
  }

  return {
    ...state,
    error,
    isDone: (id: string, date: string) => (state.checks[id] ?? []).includes(date),
    add: (title: string, weekdays: number[]) =>
      run({ type: "add", title, weekdays }, () => addRoutineItem(title, weekdays), "add the habit", weekdays.length > 1 ? `Added to ${weekdays.length} days` : "Added"),
    remove: (id: string) => run({ type: "remove", id }, () => removeRoutineItem(id), "remove the habit"),
    reorder: (weekday: number, ids: string[]) =>
      run({ type: "reorder", weekday, ids }, () => reorderRoutine(weekday, ids), "save the new order"),
    toggle: (id: string, date: string, done: boolean) =>
      run({ type: "toggle", id, date, done }, () => toggleRoutineCheck(id, date, done), done ? "tick it off" : "untick it"),
  };
}
