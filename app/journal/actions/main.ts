"use server";

import { isISODate } from "@/lib/mics/date";
import { revalidatePath } from "next/cache";
import { MOODS } from "@/constants/journal";
import { getEntriesBefore, removeEntry, upsertEntry } from "../store/main";
import type { JournalEntry, JournalFormValues } from "@/types/journal";

type Result = { error?: string };

export async function saveEntry(id: string | null, values: JournalFormValues): Promise<Result> {
  const content = values.content.trim();
  if (!isISODate(values.date)) return { error: "Pick a valid date." };
  if (!MOODS.some((m) => m.value === values.mood)) return { error: "Pick a mood." };
  if (!content) return { error: "Write something first." };

  try {
    await upsertEntry(id, { ...values, content, prompt: values.prompt.trim() });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't save the entry." };
  }
  refresh();
  return {};
}

export async function deleteEntry(id: string): Promise<Result> {
  try {
    await removeEntry(id);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't delete the entry." };
  }
  refresh();
  return {};
}

// Journal, the calendar, and the Overview (its "latest entry" card)
function refresh() {
  revalidatePath("/journal");
  revalidatePath("/calendar");
  revalidatePath("/main");
}

/** Older entries, for journals longer than what's loaded up front */
export async function loadOlderEntries(before: string): Promise<Result & { entries?: JournalEntry[] }> {
  if (!isISODate(before)) return { error: "Bad date." };
  try {
    return { entries: await getEntriesBefore(before) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't load older entries." };
  }
}
