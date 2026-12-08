"use client";

import { useOptimistic, useTransition } from "react";
import { removeTask, setTaskCompleted } from "@/app/progress/actions/main";
import { keepScroll } from "@/lib/keepScroll";
import { syncFailed } from "@/lib/syncError";
import type { DeleteScope, TodoTask } from "@/types/Progress/progress";

type Action = { type: "toggle"; id: string; date: string } | { type: "remove"; task: TodoTask; scope: DeleteScope };

/** Which tasks a delete takes with it (recurring: one occurrence, this and later ones, or all) */
export function removedBy(t: TodoTask, scope: DeleteScope) {
  return (x: TodoTask) =>
    x.id === t.id || (!!t.seriesId && x.seriesId === t.seriesId && !x.detached && (scope === "series" || (scope === "following" && x.date >= t.date)));
}

// Instant toggle/delete while the server catches up. If the server call fails,
// useOptimistic drops the change (rollback) and the user gets an error toast with Retry.
export function useOptimisticTasks(tasks: TodoTask[]) {
  const [, startTransition] = useTransition();
  const [items, apply] = useOptimistic(tasks, (state: TodoTask[], action: Action) =>
    action.type === "remove"
      ? state.filter((x) => !removedBy(action.task, action.scope)(x))
      : state.map((t) => (t.id === action.id && t.date === action.date ? { ...t, completed: !t.completed } : t)),
  );

  // Flip completion of this task / this one occurrence
  function toggle(t: TodoTask) {
    const completed = !t.completed;
    startTransition(async () => {
      apply({ type: "toggle", id: t.id, date: t.date });
      const res = await keepScroll(() => setTaskCompleted(t.id, completed)).catch((err: Error) => ({ error: err.message }));
      if (res?.error) syncFailed(completed ? "complete the task" : "reopen the task", () => toggle(t), new Error(res.error));
    });
  }

  function remove(t: TodoTask, scope: DeleteScope = "occurrence") {
    startTransition(async () => {
      apply({ type: "remove", task: t, scope });
      const res = await keepScroll(() => removeTask(t.id, scope)).catch((err: Error) => ({ error: err.message }));
      if (res?.error) syncFailed("delete the task", () => remove(t, scope), new Error(res.error));
    });
  }

  return { items, toggle, remove };
}
