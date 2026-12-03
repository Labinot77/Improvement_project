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

type ScheduleInput = { allDay?: boolean; startTime?: string | null; endTime?: string | null; endDate?: string | null };

/**
 * The scheduling rules, applied on every save:
 * - no start AND end time -> all-day (times cleared)
 * - all-day switched on -> times ignored
 * - both times given (and all-day off) -> timed; the end must be after the start
 * - an end date only counts when it's after the start date
 */
function cleanSchedule(date: string, s: ScheduleInput) {
  const start = cleanTime(s.startTime);
  const end = cleanTime(s.endTime);
  const endDate = s.endDate && DATE.test(s.endDate) && s.endDate > date ? s.endDate : null;
  if (s.endDate && DATE.test(s.endDate) && s.endDate < date) throw new Error("The end date can't be before the start date");
  const allDay = s.allDay === true || !start || !end;
  if (!allDay && !endDate && end! <= start!) throw new Error("The end time must be after the start time");
  return { allDay, startTime: allDay ? null : start, endTime: allDay ? null : end, endDate };
}

// Create a task (unknown categories fall back to the default)
export async function createTask(input: {
  date: string;
  title: string;
  description?: string;
  category?: string;
  priority?: number | null;
} & ScheduleInput) {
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
    ...cleanSchedule(input.date, input),
  });
  refresh();
}

// Edit a task (same record: date, title, details, priority, time)
export async function editTask(
  id: string,
  input: { date?: string; title?: string; description?: string; category?: string; priority?: number | null } & ScheduleInput,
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
  // Schedule: sent together with the date by the task form
  if (input.allDay !== undefined || input.startTime !== undefined || input.endTime !== undefined || input.endDate !== undefined) {
    if (!input.date) throw new Error("Send the date with the schedule");
    Object.assign(patch, cleanSchedule(input.date, input));
  }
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
