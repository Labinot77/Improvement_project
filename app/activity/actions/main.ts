"use server";

import { revalidatePath } from "next/cache";
import { ALL_ACTIVITY_TYPES, CARDIO_TYPES, DISTANCE_TYPES } from "@/constants/fitness";
import { addDays } from "date-fns";
import { formatDate, isISODate } from "@/lib/mics/date";
import { deleteActivity, deleteTemplate, insertWorkout, updateWorkout, writeTemplate } from "@/app/activity/store/main";
import type { IntensityLevel, TemplateExercise, WorkoutInput } from "@/types/fitness";


// Re-render Activity and the overview
function refresh() {
  revalidatePath("/activity");
  revalidatePath("/main");
  revalidatePath("/calendar");
}

// Clamp to a whole number in range
const int = (v: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number(v) || 0)));

const UUID = /^[0-9a-f-]{36}$/i;

/**
 * Validate and save a session: creates one when `id` is null, otherwise updates that
 * session in place (never a duplicate). Returns { error } for the form, or { id }.
 */
export async function saveWorkout(id: string | null, input: WorkoutInput): Promise<{ error?: string; id?: string }> {
  if (id !== null && !UUID.test(id)) return { error: "That workout can't be edited." };
  if (!isISODate(input.date)) return { error: "Pick a date." };
  if (input.date > formatDate(addDays(new Date(), 1))) return { error: "That date is in the future." };

  const type = ALL_ACTIVITY_TYPES.includes(input.type ?? "Gym") ? (input.type ?? "Gym") : "Other";
  const durationMins = int(input.durationMins, 0, 600);
  if (!durationMins) return { error: "How long was the session?" };

  let exercises: WorkoutInput["exercises"] = [];
  let cardio: WorkoutInput["cardio"] = null;
  let distanceKm: number | null = null;

  if (type === "Gym") {
    exercises = input.exercises
      .map((ex) => ({
        name: ex.name.trim().slice(0, 60),
        sets: ex.sets
          .filter((s) => Number(s.reps) > 0)
          .map((s) => ({ reps: int(s.reps, 1, 200), weightKg: Math.max(0, Math.round(Number(s.weightKg) * 4) / 4 || 0) })),
      }))
      .filter((ex) => ex.name && ex.sets.length);

    cardio =
      input.cardio && CARDIO_TYPES.includes(input.cardio.type) && Number(input.cardio.mins) > 0
        ? {
            type: input.cardio.type,
            mins: int(input.cardio.mins, 1, 600),
            distanceKm: input.cardio.distanceKm ? Math.max(0, Math.round(Number(input.cardio.distanceKm) * 100) / 100) : null,
          }
        : null;

    if (!exercises.length && !cardio) return { error: "Add at least one exercise with reps, or a cardio block." };
  } else if (DISTANCE_TYPES.includes(type) && input.distanceKm) {
    const km = Math.round(Number(input.distanceKm) * 100) / 100;
    if (!(km > 0) || km > 1000) return { error: "Enter a distance between 0 and 1000 km." };
    distanceKm = km;
  }

  const clean: WorkoutInput = {
    type,
    date: input.date,
    workoutName: input.workoutName.trim().slice(0, 40),
    durationMins,
    intensity: int(input.intensity, 1, 5) as IntensityLevel,
    notes: input.notes.trim().slice(0, 1000),
    exercises,
    cardio,
    distanceKm,
  };

  try {
    const savedId = id ? (await updateWorkout(id, clean), id) : await insertWorkout(clean);
    refresh();
    return { id: savedId };
  } catch (e) {
    return { error: e instanceof Error ? `Couldn't save: ${e.message}` : "Couldn't save the workout." };
  }
}

// Delete a session
export async function removeActivity(id: string): Promise<{ error?: string }> {
  try {
    await deleteActivity(id);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't delete the workout." };
  }
  refresh();
  return {};
}

// Create or update a program day
export async function saveTemplate(id: string | null, input: { name: string; exercises: TemplateExercise[] }) {
  const name = input.name.trim().slice(0, 40);
  if (!name) return { error: "Name the workout, e.g. Push day." };
  const exercises = input.exercises
    .map((e) => ({ name: e.name.trim().slice(0, 60), sets: int(e.sets, 1, 10), reps: int(e.reps, 1, 50) }))
    .filter((e) => e.name);
  if (!exercises.length) return { error: "Add at least one exercise." };
  try {
    await writeTemplate(id, { name, exercises });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't save the workout." };
  }
  revalidatePath("/activity");
  return {};
}

// Delete a program day
export async function removeTemplate(id: string): Promise<{ error?: string }> {
  try {
    await deleteTemplate(id);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't delete the workout." };
  }
  revalidatePath("/activity");
  return {};
}
