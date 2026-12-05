"use server";

import { revalidatePath } from "next/cache";
import { MOODS } from "@/constants/journal";
import { getEntriesBefore, removeEntry, upsertEntry } from "../store/main";
import type { JournalEntry, JournalFormValues } from "@/types/journal";

type Result = { error?: string };

export async function saveEntry(id: string | null, values: JournalFormValues): Promise<Result> {
  const content = values.content.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.date)) return { error: "Pick a valid date." };
  if (!MOODS.some((m) => m.value === values.mood)) return { error: "Pick a mood." };
  if (!content) return { error: "Write something first." };

  try {
    await upsertEntry(id, { ...values, content, prompt: values.prompt.trim() });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't save the entry." };
  }
  revalidatePath("/journal");
  revalidatePath("/calendar");
  return {};
}

export async function deleteEntry(id: string): Promise<Result> {
  try {
    await removeEntry(id);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't delete the entry." };
  }
  revalidatePath("/journal");
  revalidatePath("/calendar");
  return {};
}
/** Older entries, for journals longer than what's loaded up front */
export async function loadOlderEntries(before: string): Promise<Result & { entries?: JournalEntry[] }> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(before)) return { error: "Bad date." };
  try {
    return { entries: await getEntriesBefore(before) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't load older entries." };
  }
}
