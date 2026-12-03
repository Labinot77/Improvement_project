"use server";

import { revalidatePath } from "next/cache";
import { CATEGORIES, DEFAULT_CATEGORY } from "@/constants/progress/template";
import { deleteTask, insertTask, updateTask, updateTaskCompleted } from "@/app/progress/store/main";

// Re-render Progress, the dashboard (today's tasks) and the calendar
function refresh() {
  revalidatePath("/progress");
  revalidatePath("/main");
  revalidatePath("/calendar");
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const cleanPriority = (p: unknown) => (p === 1 || p === 2 || p === 3 ? p : null);
const cleanTime = (t: unknown) => (typeof t === "string" && TIME.test(t) ? t : null);

// Create a task (unknown categories fall back to the default)
export async function createTask(input: {
  date: string;
  title: string;
  description?: string;
  category?: string;
  priority?: number | null;
  dueTime?: string | null;
}) {
  const title = input.title.trim();
  if (!title || !DATE.test(input.date)) return;

  const category = (CATEGORIES as readonly string[]).includes(input.category ?? "")
    ? (input.category as string)
    : DEFAULT_CATEGORY;

  await insertTask({
    date: input.date,
    title,
    description: (input.description ?? "").trim(),
    category,
    priority: cleanPriority(input.priority),
    dueTime: cleanTime(input.dueTime),
  });
  refresh();
}

// Edit a task (same record: date, title, details, priority, time)
export async function editTask(
  id: string,
  input: { date?: string; title?: string; description?: string; category?: string; priority?: number | null; dueTime?: string | null },
) {
  const patch: Parameters<typeof updateTask>[1] = {};
  if (input.date !== undefined) {
    if (!DATE.test(input.date)) throw new Error("Invalid date");
    patch.date = input.date;
  }
  if (input.title !== undefined) {
    const title = input.title.trim().slice(0, 200);
    if (!title) throw new Error("A task needs a name");
    patch.title = title;
  }
  if (input.description !== undefined) patch.description = input.description.trim();
  if (input.category !== undefined)
    patch.category = (CATEGORIES as readonly string[]).includes(input.category) ? input.category : DEFAULT_CATEGORY;
  if (input.priority !== undefined) patch.priority = cleanPriority(input.priority);
  if (input.dueTime !== undefined) patch.dueTime = cleanTime(input.dueTime);
  await updateTask(id, patch);
  refresh();
}

// Mark a task done / not done
export async function setTaskCompleted(id: string, completed: boolean) {
  await updateTaskCompleted(id, completed);
  refresh();
}

// Delete a task
export async function removeTask(id: string) {
  await deleteTask(id);
  refresh();
}
