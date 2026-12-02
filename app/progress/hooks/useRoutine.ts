"use client";

import { useOptimistic, useState, useTransition } from "react";
import { addRoutineItem, removeRoutineItem, toggleRoutineCheck } from "@/app/progress/actions/routine";
import { keepScroll } from "@/lib/keepScroll";
import type { RoutineChecks, RoutineItem } from "@/types/Routine/routine";
import { toast } from "sonner";

type State = { items: RoutineItem[]; checks: RoutineChecks };
type Action =
  | { type: "add"; title: string; weekdays: number[] }
  | { type: "remove"; id: string }
  | { type: "toggle"; id: string; date: string; done: boolean };

function reduce(state: State, a: Action): State {
  if (a.type === "add") {
    const has = (d: number) => state.items.some((i) => i.weekday === d && i.title.toLowerCase() === a.title.toLowerCase());
    const added = a.weekdays.filter((d) => !has(d)).map((weekday) => ({ id: `temp-${weekday}-${a.title}`, weekday, title: a.title, position: 9999 }));
    return { ...state, items: [...state.items, ...added] };
  }
  if (a.type === "remove") return { ...state, items: state.items.filter((i) => i.id !== a.id) };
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

  function run(action: Action, call: () => Promise<{ error?: string } | void>, done?: string) {
    setError("");
    startTransition(async () => {
      apply(action);
      try {
        const res = await keepScroll(call);
        if (res && res.error) setError(res.error);
        else if (done) toast.success(done);
      } catch {
        setError("Couldn't save that. Try again.");
      }
    });
  }

  return {
    ...state,
    error,
    isDone: (id: string, date: string) => (state.checks[id] ?? []).includes(date),
    add: (title: string, weekdays: number[]) => run({ type: "add", title, weekdays }, () => addRoutineItem(title, weekdays), weekdays.length > 1 ? `Added to ${weekdays.length} days` : "Added"),
    remove: (id: string) => run({ type: "remove", id }, () => removeRoutineItem(id)),
    toggle: (id: string, date: string, done: boolean) =>
      run({ type: "toggle", id, date, done }, () => toggleRoutineCheck(id, date, done)),
  };
}
