"use server";

import { revalidatePath } from "next/cache";
import { deleteRoutineItem, insertRoutineItems, setRoutineCheck, setRoutineOrder } from "@/app/progress/store/routine";
import { addDays } from "date-fns";
import { formatDate } from "@/lib/mics/date";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

// Add a non-negotiable to one or more weekdays; returns an error for the form
export async function addRoutineItem(title: string, weekdays: number[]) {
  const clean = title.trim().slice(0, 120);
  const days = [...new Set(weekdays)].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
  if (!clean) return { error: "Give it a name." };
  if (!days.length) return { error: "Pick at least one day." };
  await insertRoutineItems(clean, days);
  revalidatePath("/progress");
  revalidatePath("/calendar");
  return {};
}

// Remove it from that one day (its history goes with it)
export async function removeRoutineItem(id: string) {
  await deleteRoutineItem(id);
  revalidatePath("/progress");
  revalidatePath("/calendar");
}

// Tick / untick for a date (not in the future; one day of slack for time zones ahead of the server)
export async function toggleRoutineCheck(itemId: string, date: string, done: boolean) {
  if (!DATE.test(date) || date > formatDate(addDays(new Date(), 1))) return;
  await setRoutineCheck(itemId, date, done);
  revalidatePath("/progress");
  revalidatePath("/calendar");
}

// Reorder one day's items (drag and drop)
const UUID = /^[0-9a-f-]{36}$/i;
export async function reorderRoutine(weekday: number, ids: string[]) {
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) return;
  const clean = [...new Set(ids)].filter((id) => UUID.test(id)).slice(0, 100);
  if (!clean.length) return;
  await setRoutineOrder(weekday, clean);
  revalidatePath("/progress");
  revalidatePath("/calendar");
}
