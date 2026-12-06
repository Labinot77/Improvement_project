"use client";

import { useOptimistic, useTransition } from "react";
import { toast } from "@/lib/toast";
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

  // Set completion; finishing a task gets a small toast with Undo
  function setDone(t: TodoTask, completed: boolean, announce: boolean) {
    let toastId: string | number | undefined;
    if (announce && completed) {
      const left = items.filter((x) => !x.completed && x.id !== t.id && x.date === t.date).length;
      toastId = toast.success(left === 0 ? "All done. Nice work." : "Task completed", {
        description: t.title,
        action: { label: "Undo", onClick: () => setDone({ ...t, completed: true }, false, false) },
      });
    }
    startTransition(async () => {
      apply({ type: "toggle", id: t.id });
      try {
        await keepScroll(() => setTaskCompleted(t.id, completed));
      } catch (err) {
        if (toastId !== undefined) toast.dismiss(toastId);
        syncFailed(completed ? "complete the task" : "reopen the task", () => setDone(t, completed, announce), err);
      }
    });
  }

  // Flip completion
  function toggle(t: TodoTask) {
    setDone(t, !t.completed, true);
  }

  // Delete task
  function remove(t: TodoTask) {
    const toastId = toast("Task deleted", { description: t.title });
    startTransition(async () => {
      apply({ type: "remove", id: t.id });
      try {
        await keepScroll(() => removeTask(t.id));
      } catch (err) {
        toast.dismiss(toastId);
        syncFailed("delete the task", () => remove(t), err);
      }
    });
  }

  return { items, toggle, remove };
}
