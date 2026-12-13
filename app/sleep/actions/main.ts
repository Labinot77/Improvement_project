"use server";

import { revalidatePath } from "next/cache";
import { deleteSleep, upsertSleep } from "@/app/sleep/store/main";
import { calcDuration } from "@/app/sleep/data/main";
import { isISODate } from "@/lib/mics/date";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// Re-render Sleep and the overview
function refresh() {
  revalidatePath("/sleep");
  revalidatePath("/main");
  revalidatePath("/calendar");
}

// Save a night (duration is derived); returns an error for the form
export async function saveSleep(input: { date: string; bedtime: string; wakeTime: string; notes: string }) {
  if (!isISODate(input.date)) return { error: "Pick a valid date." };
  if (!TIME.test(input.bedtime) || !TIME.test(input.wakeTime)) return { error: "Enter both times." };
  try {
    await upsertSleep({
      ...input,
      durationHours: calcDuration(input.bedtime, input.wakeTime),
      notes: input.notes.trim().slice(0, 2000),
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't save the night." };
  }
  refresh();
  return {};
}

// Delete a night
export async function removeSleep(id: string): Promise<{ error?: string }> {
  try {
    await deleteSleep(id);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't delete the night." };
  }
  refresh();
  return {};
}
