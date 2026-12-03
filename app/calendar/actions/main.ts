"use server";

import { revalidatePath } from "next/cache";
import { deleteEvent, getEvent, insertEvent, searchCalendar, setActivityDate, setEventFields, updateEvent, type SearchHit } from "@/app/calendar/store/main";
import { updateTask } from "@/app/progress/store/main";
import type { EventInput, Recurrence } from "@/types/calendar";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const UUID = /^[0-9a-f-]{36}$/i;
const RECURRENCES: Recurrence[] = ["none", "daily", "weekly", "monthly"];

// The calendar shows every section, so a change here refreshes those pages too
function refresh(...paths: string[]) {
  revalidatePath("/calendar");
  revalidatePath("/main");
  for (const p of paths) revalidatePath(p);
}

function dayBefore(date: string) {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

type Result = { error?: string };

/* --------------------------------- Events --------------------------------- */

function cleanEvent(e: EventInput): EventInput | string {
  const title = e.title?.trim().slice(0, 120);
  if (!title) return "Give the event a name.";
  if (!DATE.test(e.date)) return "Pick a date.";
  const recurrence = RECURRENCES.includes(e.recurrence) ? e.recurrence : "none";
  const allDay = !!e.allDay;
  const startTime = allDay ? null : e.startTime;
  const endTime = allDay ? null : e.endTime || null;
  if (!allDay) {
    if (!startTime || !TIME.test(startTime)) return "Pick a start time.";
    if (endTime && (!TIME.test(endTime) || endTime <= startTime)) return "The end time must be after the start time.";
  }
  const endDate = allDay && e.endDate && DATE.test(e.endDate) ? e.endDate : null;
  if (endDate && endDate < e.date) return "The end date can't be before the start date.";
  if (recurrence !== "none" && endDate && endDate > e.date) return "Repeating events can't span several days.";
  const until = recurrence !== "none" && e.recurrenceUntil && DATE.test(e.recurrenceUntil) ? e.recurrenceUntil : null;
  if (until && until < e.date) return "“Repeat until” must be on or after the first day.";
  return { title, notes: (e.notes ?? "").trim().slice(0, 2000), date: e.date, endDate, allDay, startTime, endTime, recurrence, recurrenceUntil: until };
}

/**
 * Create or edit an event.
 * scope "all": edit the whole series (or a one-off event).
 * scope "one": for a repeating event, change only the occurrence on `occurrence`:
 *   that date is excluded from the series and saved as its own one-off event.
 */
export async function saveEvent(id: string | null, input: EventInput, scope: "all" | "one" = "all", occurrence?: string): Promise<Result & { id?: string }> {
  const e = cleanEvent(input);
  if (typeof e === "string") return { error: e };
  try {
    if (!id) {
      const newId = await insertEvent(e);
      refresh();
      return { id: newId };
    }
    if (!UUID.test(id)) return { error: "That event can't be edited." };
    if (scope === "one") {
      if (!occurrence || !DATE.test(occurrence)) return { error: "Pick the occurrence to change." };
      const series = await getEvent(id);
      if (!series) return { error: "That event no longer exists." };
      await setEventFields(id, { exceptions: [...new Set([...series.exceptions, occurrence])] });
      const newId = await insertEvent({ ...e, recurrence: "none", recurrenceUntil: null });
      refresh();
      return { id: newId };
    }
    await updateEvent(id, e);
    refresh();
    return { id };
  } catch (err) {
    return { error: err instanceof Error ? `Couldn't save: ${err.message}` : "Couldn't save the event." };
  }
}

/**
 * Delete an event. For a repeating event:
 * "one" removes just that day, "following" ends the series the day before, "all" removes everything.
 */
export async function removeEvent(id: string, scope: "all" | "one" | "following" = "all", occurrence?: string): Promise<Result> {
  if (!UUID.test(id)) return { error: "That event can't be deleted." };
  try {
    if (scope !== "all") {
      const series = await getEvent(id);
      if (!series) return {};
      if (!occurrence || !DATE.test(occurrence)) return { error: "Pick the occurrence to delete." };
      if (scope === "one") await setEventFields(id, { exceptions: [...new Set([...series.exceptions, occurrence])] });
      else if (occurrence <= series.date) await deleteEvent(id);
      else await setEventFields(id, { recurrence_until: dayBefore(occurrence) });
    } else {
      await deleteEvent(id);
    }
    refresh();
    return {};
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Couldn't delete the event." };
  }
}

/** Move an event (drag & drop / timeline). Repeating events: only that occurrence moves. */
export async function moveEvent(id: string, from: string, to: string, time?: { start: string; end: string | null }): Promise<Result> {
  if (!UUID.test(id) || !DATE.test(from) || !DATE.test(to)) return { error: "Invalid move." };
  if (time && (!TIME.test(time.start) || (time.end && (!TIME.test(time.end) || time.end <= time.start)))) return { error: "That time range isn't valid." };
  try {
    const e = await getEvent(id);
    if (!e) return { error: "That event no longer exists." };
    const timing = time && !e.allDay ? { start_time: time.start, end_time: time.end } : {};
    if (e.recurrence !== "none") {
      // Detach this occurrence, keep the rest of the series where it is
      await setEventFields(id, { exceptions: [...new Set([...e.exceptions, from])] });
      await insertEvent({
        title: e.title,
        notes: e.notes,
        date: to,
        endDate: null,
        allDay: e.allDay,
        startTime: time && !e.allDay ? time.start : e.startTime,
        endTime: time && !e.allDay ? time.end : e.endTime,
        recurrence: "none",
        recurrenceUntil: null,
      });
    } else {
      // Keep a multi-day event's length
      const span = e.endDate ? (new Date(`${e.endDate}T12:00:00`).getTime() - new Date(`${e.date}T12:00:00`).getTime()) / 86_400_000 : 0;
      const end = span ? new Date(`${to}T12:00:00`) : null;
      if (end) end.setDate(end.getDate() + Math.round(span));
      await setEventFields(id, {
        date: to,
        end_date: end ? `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, "0")}-${String(end.getDate()).padStart(2, "0")}` : null,
        ...timing,
      });
    }
    refresh();
    return {};
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Couldn't move the event." };
  }
}

/* ------------------------------ Other records ------------------------------ */

/** Move a task to another date and/or time (same task, never a copy) */
export async function moveTask(id: string, to: string, dueTime?: string | null): Promise<Result> {
  if (!UUID.test(id) || !DATE.test(to)) return { error: "Invalid move." };
  if (dueTime && !TIME.test(dueTime)) return { error: "Invalid time." };
  try {
    await updateTask(id, dueTime === undefined ? { date: to } : { date: to, dueTime });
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
