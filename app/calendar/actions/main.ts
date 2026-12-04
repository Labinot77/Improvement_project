"use server";

import { revalidatePath } from "next/cache";
import { deleteOccasion, insertOccasion, searchCalendar, setActivityDate, updateOccasion, type SearchHit } from "@/app/calendar/store/main";
import type { OccasionInput, OccasionKind } from "@/types/calendar";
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

/* ------------------------- Birthdays & occasions ------------------------- */

const OCCASION_KINDS: OccasionKind[] = ["birthday", "anniversary", "holiday", "other"];
const daysIn = (month: number) => (month === 2 ? 29 : [4, 6, 9, 11].includes(month) ? 30 : 31);

/** Create (id null) or edit an occasion. Returns { error } for the form. */
export async function saveOccasion(id: string | null, input: OccasionInput): Promise<Result> {
  const title = input.title?.trim().slice(0, 120);
  if (!title) return { error: "Give it a name." };
  const month = Math.trunc(Number(input.month));
  const day = Math.trunc(Number(input.day));
  if (!(month >= 1 && month <= 12) || !(day >= 1 && day <= daysIn(month))) return { error: "Pick a valid date." };
  const year = input.year == null ? null : Math.trunc(Number(input.year));
  if (year !== null && !(year >= 1900 && year <= 2200)) return { error: "Pick a year between 1900 and 2200." };
  if (year !== null && month === 2 && day === 29 && !((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0)) return { error: `${year} has no 29 February.` };
  const yearly = input.yearly !== false;
  if (!yearly && year === null) return { error: "A one-time occasion needs a year." };
  const clean: OccasionInput = {
    title,
    description: (input.description ?? "").trim().slice(0, 1000),
    kind: OCCASION_KINDS.includes(input.kind) ? input.kind : "other",
    month,
    day,
    year,
    yearly,
  };
  if (id !== null && !UUID.test(id)) return { error: "That occasion can't be edited." };
  try {
    if (id) await updateOccasion(id, clean);
    else await insertOccasion(clean);
    refresh();
    return {};
  } catch (err) {
    return { error: err instanceof Error ? `Couldn't save: ${err.message}` : "Couldn't save." };
  }
}

export async function removeOccasion(id: string): Promise<Result> {
  if (!UUID.test(id)) return { error: "That occasion can't be deleted." };
  try {
    await deleteOccasion(id);
    refresh();
    return {};
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Couldn't delete." };
  }
}
