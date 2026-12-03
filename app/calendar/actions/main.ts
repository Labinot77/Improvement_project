"use server";

import { revalidatePath } from "next/cache";
import { searchCalendar, setActivityDate, type SearchHit } from "@/app/calendar/store/main";
import { getTaskSpan, updateTask } from "@/app/progress/store/main";
import { shift } from "@/app/calendar/data/main";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const UUID = /^[0-9a-f-]{36}$/i;

// The calendar shows every section, so a change here refreshes those pages too
function refresh(...paths: string[]) {
  revalidatePath("/calendar");
  revalidatePath("/main");
  for (const p of paths) revalidatePath(p);
}

type Result = { error?: string };

const daysBetween = (a: string, b: string) => Math.round((new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / 86_400_000);

/**
 * Move a task (drag and drop / timeline). It's the same task, never a copy.
 * `from` is the day it was dragged from: a multi-day task moves as a whole and keeps its length.
 * `time` (timeline) sets the start and end time; a task given both becomes a timed task.
 */
export async function moveTask(id: string, from: string, to: string, time?: { start: string; end: string }): Promise<Result> {
  if (!UUID.test(id) || !DATE.test(from) || !DATE.test(to)) return { error: "Invalid move." };
  if (time && (!TIME.test(time.start) || !TIME.test(time.end) || time.end <= time.start)) return { error: "That time range isn't valid." };
  try {
    const span = await getTaskSpan(id);
    if (!span) return { error: "That task no longer exists." };
    const offset = daysBetween(from, to);
    const date = shift(span.date, offset);
    const endDate = span.endDate ? shift(span.endDate, offset) : null;
    await updateTask(id, {
      date,
      endDate,
      ...(time ? { allDay: false, startTime: time.start, endTime: time.end } : {}),
    });
    refresh("/progress");
    return {};
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Couldn't move the task." };
  }
}

/** Move a workout to another date */
export async function moveActivity(id: string, to: string): Promise<Result> {
  if (!UUID.test(id) || !DATE.test(to)) return { error: "Invalid move." };
  try {
    await setActivityDate(id, to);
    refresh("/activity");
    return {};
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Couldn't move the workout." };
  }
}

export async function search(q: string): Promise<SearchHit[]> {
  if (typeof q !== "string") return [];
  return searchCalendar(q);
}
