"use server";

import { isISODate } from "@/lib/mics/date";
import { revalidatePath } from "next/cache";
import { ALL_CATEGORIES } from "@/app/lessons/constants/Main";
import { deleteLesson, getLessons, writeLesson } from "@/app/lessons/store/main";
import type { Lesson } from "@/types/lessons";
import type { LessonFormValues } from "@/app/lessons/components/Form_modal";

const IMPACTS = ["low", "medium", "high"];

// Re-render Lessons and the overview
function refresh() {
  revalidatePath("/lessons");
  revalidatePath("/main");
  revalidatePath("/calendar");
}

type Result = { error?: string };

/*
 * Errors are returned, not thrown: in production Next.js replaces a thrown message with a generic
 * one, so "Give the lesson a title." would never reach the form. Callers throw it on the client.
 */

// Create or update a lesson
export async function saveLesson(id: string | undefined, v: LessonFormValues): Promise<Result> {
  const title = v.title.trim();
  if (!title) return { error: "Give the lesson a title." };
  if (!(ALL_CATEGORIES as readonly string[]).includes(v.category) || v.category === "All") return { error: "Pick a category." };
  if (!IMPACTS.includes(v.impact)) return { error: "Pick an impact." };
  if (!isISODate(v.date)) return { error: "Pick a date." };

  try {
    await writeLesson(id, { ...v, title, body: v.body.trim() });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't save the lesson." };
  }
  refresh();
  return {};
}

// Delete a lesson
export async function removeLesson(id: string): Promise<Result> {
  try {
    await deleteLesson(id);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't delete the lesson." };
  }
  refresh();
  return {};
}

/** The next batch of lessons, for collections longer than what's loaded up front */
export async function loadMoreLessons(offset: number): Promise<{ lessons?: Lesson[]; error?: string }> {
  if (!Number.isInteger(offset) || offset < 0) return { error: "Bad offset." };
  try {
    return { lessons: (await getLessons(offset)).lessons };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't load more lessons." };
  }
}
