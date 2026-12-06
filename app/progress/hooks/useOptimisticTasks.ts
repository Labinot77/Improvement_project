"use client";

import { useOptimistic, useTransition } from "react";
import { removeTask, setTaskCompleted } from "@/app/progress/actions/main";
import { keepScroll } from "@/lib/keepScroll";
import { syncFailed } from "@/lib/syncError";
import type { TodoTask } from "@/types/Progress/progress";

type Action = { type: "toggle"; id: string } | { type: "remove"; id: string };

// Instant toggle/delete while the server catches up. If the server call fails,
// useOptimistic drops the change (rollback) and the user gets an error toast with Retry.
export function useOptimisticTasks(tasks: TodoTask[]) {
  const [, startTransition] = useTransition();
  const [items, apply] = useOptimistic(tasks, (state: TodoTask[], action: Action) =>
    action.type === "remove"
      ? state.filter((t) => t.id !== action.id)
      : state.map((t) => (t.id === action.id ? { ...t, completed: !t.completed } : t)),
  );

  // Flip completion (shown at once; rolled back with a Retry toast if the server says no)
  function toggle(t: TodoTask) {
    const completed = !t.completed;
    startTransition(async () => {
      apply({ type: "toggle", id: t.id });
      try {
        await keepScroll(() => setTaskCompleted(t.id, completed));
      } catch (err) {
        syncFailed(completed ? "complete the task" : "reopen the task", () => toggle(t), err);
      }
    });
  }

  // Delete task
  function remove(t: TodoTask) {
    startTransition(async () => {
      apply({ type: "remove", id: t.id });
      try {
        await keepScroll(() => removeTask(t.id));
      } catch (err) {
        syncFailed("delete the task", () => remove(t), err);
      }
    });
  }

  return { items, toggle, remove };
}
