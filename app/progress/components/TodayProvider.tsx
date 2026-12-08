"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { TodoTask } from "@/types/Progress/progress";
import { useOptimisticTasks } from "../hooks/useOptimisticTasks";

type TasksContext = ReturnType<typeof useOptimisticTasks> & { today: string; todayItems: TodoTask[] };

const Ctx = createContext<TasksContext | null>(null);

/**
 * Every task the To-do page shows (today, upcoming, overdue, done, open), as one optimistic list,
 * so ticking a task moves it between views at once and the progress ring follows.
 */
export function TasksProvider({ tasks, today, children }: { tasks: TodoTask[]; today: string; children: ReactNode }) {
  const state = useOptimisticTasks(tasks);
  const todayItems = useMemo(() => state.items.filter((t) => t.date === today || (t.date < today && !!t.endDate && t.endDate >= today)), [state.items, today]);
  return <Ctx.Provider value={{ ...state, today, todayItems }}>{children}</Ctx.Provider>;
}

export function useTasks() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useTasks must be used inside TasksProvider");
  return ctx;
}

/** Today's tasks (the progress ring) */
export function useToday() {
  const { todayItems, toggle, remove } = useTasks();
  return { items: todayItems, toggle, remove };
}
