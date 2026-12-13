"use server";

import { revalidatePath } from "next/cache";
import { ALL_ACTIVITY_TYPES, DISTANCE_TYPES } from "@/constants/fitness";
import { isISODate } from "@/lib/mics/date";
import { userTodayFromDevice } from "@/lib/user/today";
import {
  deleteActivity,
  deleteExercise,
  deleteTemplate,
  getActivities,
  getExercises,
  getTemplates,
  writeExercise,
  writeExerciseStatus,
  writeTemplate,
  writeWorkout,
} from "@/app/activity/store/main";
import { lastPerformance } from "@/app/activity/data/main";
import type { Exercise, ExerciseInput, ExerciseStatus, IntensityLevel, LastSets, Measure, TemplateInput, WorkoutInput, WorkoutSet, WorkoutTemplate } from "@/types/fitness";

// Re-render Activity and the pages that show sessions
function refresh() {
  revalidatePath("/activity");
  revalidatePath("/main");
  revalidatePath("/calendar");
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MEASURES: Measure[] = ["weight_reps", "reps", "time", "distance_time"];
const STATUSES: ExerciseStatus[] = ["active", "trying", "archived"];

// Whole number in range, or null when empty / zero
function count(v: unknown, max: number): number | null {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? Math.min(n, max) : null;
}
// Clamp to a whole number in range
const int = (v: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number(v) || 0)));
const clean = (s: unknown, max: number) => String(s ?? "").trim().slice(0, max);

/** Keep only the fields the exercise's measure uses; null when the set is empty */
function cleanSet(s: WorkoutSet, measure: Measure): WorkoutSet | null {
  const reps = count(s.reps, 1000);
  const weightKg = Math.min(2000, Math.max(0, Math.round(Number(s.weightKg) * 4) / 4 || 0));
  const durationSecs = count(s.durationSecs, 86400);
  const distanceM = Number(s.distanceM) > 0 ? Math.min(1_000_000, Math.round(Number(s.distanceM))) : null;
  switch (measure) {
    case "weight_reps":
      return reps ? { reps, weightKg, durationSecs: null, distanceM: null } : null;
    case "reps":
      return reps ? { reps, weightKg, durationSecs: null, distanceM: null } : null; // weight = added load, optional
    case "time":
      return durationSecs ? { reps: null, weightKg, durationSecs, distanceM: null } : null;
    case "distance_time":
      return durationSecs || distanceM ? { reps: null, weightKg: 0, durationSecs, distanceM } : null;
  }
}

/* -------------------------------- Library -------------------------------- */

/**
 * Everything the workout and template drawers need, loaded when they open (they can be opened
 * from any page): the exercise library and the last sets done of each exercise.
 */
export async function loadLibrary(): Promise<{ exercises: Exercise[]; last: LastSets; templates: WorkoutTemplate[]; error?: string }> {
  const [{ exercises, error }, { activities }, templates] = await Promise.all([getExercises(), getActivities(), getTemplates()]);
  if (error) return { exercises: [], last: {}, templates: [], error };
  return { exercises, last: lastPerformance(activities), templates };
}

/** Create (id null) or update an exercise. Returns the saved exercise for the form that asked. */
export async function saveExercise(id: string | null, input: ExerciseInput): Promise<{ error?: string; exercise?: Exercise }> {
  if (id !== null && !UUID.test(id)) return { error: "That exercise can't be edited." };
  const name = clean(input.name, 60).replace(/\s+/g, " ");
  if (!name) return { error: "Name the exercise." };
  if (!MEASURES.includes(input.measure)) return { error: "Pick how it's measured." };
  const status = STATUSES.includes(input.status) ? input.status : "active";
  const res = await writeExercise(
    id,
    {
      name,
      muscle: clean(input.muscle, 30),
      measure: input.measure,
      equipment: clean(input.equipment, 40),
      notes: clean(input.notes, 2000),
      status,
    },
    await userTodayFromDevice(),
  );
  if (res.error) return { error: res.error };
  refresh();
  return { exercise: res.exercise };
}

/** Adopt (active), try (trying), drop / archive (archived) or restore an exercise */
export async function setExerciseStatus(id: string, status: ExerciseStatus): Promise<{ error?: string }> {
  if (!UUID.test(id) || !STATUSES.includes(status)) return { error: "That exercise can't be changed." };
  try {
    await writeExerciseStatus(id, status, await userTodayFromDevice());
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't update the exercise." };
  }
  refresh();
  return {};
}

/** Delete an exercise; if you've logged it, it's archived instead so your history stays */
export async function removeExercise(id: string): Promise<{ error?: string; archived?: boolean }> {
  if (!UUID.test(id)) return { error: "That exercise can't be removed." };
  try {
    const result = await deleteExercise(id);
    refresh();
    return { archived: result === "archived" };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't remove the exercise." };
  }
}

/* -------------------------------- Workouts ------------------------------- */

/**
 * Validate and save a session: creates one when `id` is null, otherwise replaces that session's
 * exercises and sets in place. Returns { error } for the form, or { id }.
 */
export async function saveWorkout(id: string | null, input: WorkoutInput): Promise<{ error?: string; id?: string }> {
  if (id !== null && !UUID.test(id)) return { error: "That workout can't be edited." };
  if (!isISODate(input.date)) return { error: "Pick a date." };
  const today = await userTodayFromDevice();
  if (input.date > today) return { error: "That date is in the future." };

  const type = ALL_ACTIVITY_TYPES.includes(input.type) ? input.type : "Other";
  const durationMins = int(input.durationMins, 0, 600);
  if (!durationMins) return { error: "How long was the session?" };

  let entries: WorkoutInput["entries"] = [];
  let distanceKm: number | null = null;

  if (type === "Gym") {
    // Measures come from the library, never from the form
    const { exercises, error } = await getExercises();
    if (error) return { error: `Couldn't load your exercises: ${error}` };
    const byId = new Map(exercises.map((e) => [e.id, e]));
    entries = input.entries
      .filter((e) => UUID.test(e.exerciseId) && byId.has(e.exerciseId))
      .map((e) => {
        const measure = byId.get(e.exerciseId)!.measure;
        const feel = count(e.feel, 5);
        return {
          exerciseId: e.exerciseId,
          note: clean(e.note, 500),
          feel,
          sets: e.sets.map((s) => cleanSet(s, measure)).filter((s): s is WorkoutSet => !!s).slice(0, 50),
        };
      })
      .filter((e) => e.sets.length)
      .slice(0, 40);
    if (!entries.length) return { error: "Fill in at least one set." };
  } else if (DISTANCE_TYPES.includes(type) && input.distanceKm) {
    const km = Math.round(Number(input.distanceKm) * 100) / 100;
    if (!(km > 0) || km > 1000) return { error: "Enter a distance between 0 and 1000 km." };
    distanceKm = km;
  }

  const data: WorkoutInput = {
    type,
    date: input.date,
    workoutName: clean(input.workoutName, 40),
    durationMins,
    intensity: int(input.intensity, 1, 5) as IntensityLevel,
    notes: clean(input.notes, 1000),
    distanceKm,
    templateId: type === "Gym" && input.templateId && UUID.test(input.templateId) ? input.templateId : null,
    entries,
  };

  try {
    const savedId = await writeWorkout(id, data);
    refresh();
    return { id: savedId };
  } catch (e) {
    return { error: e instanceof Error ? `Couldn't save: ${e.message}` : "Couldn't save the workout." };
  }
}

// Delete a session
export async function removeActivity(id: string): Promise<{ error?: string }> {
  if (!UUID.test(id)) return { error: "That workout can't be deleted." };
  try {
    await deleteActivity(id);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't delete the workout." };
  }
  refresh();
  return {};
}

/* ------------------------------- Templates ------------------------------- */

// Create or update a template
export async function saveTemplate(id: string | null, input: TemplateInput): Promise<{ error?: string }> {
  if (id !== null && !UUID.test(id)) return { error: "That template can't be edited." };
  const name = clean(input.name, 40);
  if (!name) return { error: "Name the template, e.g. Push day." };
  const exercises = input.exercises
    .filter((e) => UUID.test(e.exerciseId))
    .map((e) => ({ exerciseId: e.exerciseId, sets: int(e.sets, 1, 20), reps: count(e.reps, 1000), secs: count(e.secs, 86400) }))
    .slice(0, 40);
  if (!exercises.length) return { error: "Add at least one exercise." };
  try {
    await writeTemplate(id, { name, exercises });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't save the template." };
  }
  revalidatePath("/activity");
  return {};
}

// Delete a template
export async function removeTemplate(id: string): Promise<{ error?: string }> {
  if (!UUID.test(id)) return { error: "That template can't be deleted." };
  try {
    await deleteTemplate(id);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't delete the template." };
  }
  revalidatePath("/activity");
  return {};
}
