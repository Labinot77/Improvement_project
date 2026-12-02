"use client";

import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { removeTask, setTaskCompleted } from "@/app/progress/actions/main";
import { keepScroll } from "@/lib/keepScroll";
import type { TodoTask } from "@/types/Progress/progress";

type Action = { type: "toggle"; id: string } | { type: "remove"; id: string };

// Instant toggle/delete while the server catches up
export function useOptimisticTasks(tasks: TodoTask[]) {
  const [, startTransition] = useTransition();
  const [items, apply] = useOptimistic(tasks, (state: TodoTask[], action: Action) =>
    action.type === "remove"
      ? state.filter((t) => t.id !== action.id)
      : state.map((t) => (t.id === action.id ? { ...t, completed: !t.completed } : t)),
  );

  // Set completion; finishing a task gets a small toast with Undo
  function setDone(t: TodoTask, completed: boolean, announce: boolean) {
    startTransition(async () => {
      apply({ type: "toggle", id: t.id });
      await keepScroll(() => setTaskCompleted(t.id, completed));
    });
    if (announce && completed) {
      const left = items.filter((x) => !x.completed && x.id !== t.id && x.date === t.date).length;
      toast.success(left === 0 ? "All done. Nice work." : "Task completed", {
        description: t.title,
        action: { label: "Undo", onClick: () => setDone({ ...t, completed: true }, false, false) },
      });
    }
  }

  // Flip completion
  function toggle(t: TodoTask) {
    setDone(t, !t.completed, true);
  }

  // Delete task
  function remove(t: TodoTask) {
    startTransition(async () => {
      apply({ type: "remove", id: t.id });
      await keepScroll(() => removeTask(t.id));
    });
    toast("Task deleted", { description: t.title });
  }

  return { items, toggle, remove };
}
