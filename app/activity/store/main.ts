import "server-only";
import { subDays } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/user/getUser_server";
import { formatDate } from "@/lib/mics/date";
import type {
  Activity,
  ActivityType,
  Exercise,
  ExerciseInput,
  ExerciseStatus,
  IntensityLevel,
  Measure,
  TemplateInput,
  WorkoutInput,
  WorkoutTemplate,
} from "@/types/fitness";

/*
 * Tables: activities (one row per session) → workout_exercises (an exercise in that session)
 * → workout_sets. Exercises come from the user's own library (exercises); templates link to it
 * through template_exercises. Sessions and templates are saved by database functions
 * (save_workout, save_workout_template) so each save is one transaction.
 */

type ExerciseRef = { name: string; muscle: string | null; measure: string; status: string } | null;
// An embedded many-to-one row (PostgREST returns an object; typed loosely as either)
const one = (r: ExerciseRef | ExerciseRef[]) => (Array.isArray(r) ? (r[0] ?? null) : r);
type SetRow = { set_index: number; reps: number | null; weight_kg: number | string; duration_secs: number | null; distance_m: number | string | null };
type EntryRow = { exercise_id: string; position: number; note: string; feel: number | null; exercises: ExerciseRef | ExerciseRef[]; workout_sets: SetRow[] | null };
type Row = {
  id: string;
  date: string;
  type: string;
  duration_mins: number;
  intensity: number | null;
  notes: string | null;
  created_at: string;
  workout_name: string | null;
  distance_km: number | string | null;
  template_id: string | null;
  workout_exercises: EntryRow[] | null;
};

const num = (v: number | string | null) => (v === null ? null : Number(v));

// DB row -> Activity (exercises and sets in logged order)
export function toActivity(r: Row): Activity {
  return {
    id: r.id,
    date: r.date,
    type: r.type as ActivityType,
    durationMins: r.duration_mins,
    intensity: (r.intensity ?? 3) as IntensityLevel,
    notes: r.notes ?? "",
    createdAt: r.created_at,
    workoutName: r.workout_name,
    distanceKm: num(r.distance_km),
    templateId: r.template_id,
    entries: [...(r.workout_exercises ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((e) => ({ ...e, ex: one(e.exercises) }))
      .map((e) => ({
        exerciseId: e.exercise_id,
        name: e.ex?.name ?? "Exercise",
        muscle: e.ex?.muscle ?? null,
        measure: (e.ex?.measure ?? "weight_reps") as Measure,
        status: (e.ex?.status ?? "active") as ExerciseStatus,
        note: e.note ?? "",
        feel: e.feel,
        sets: [...(e.workout_sets ?? [])]
          .sort((a, b) => a.set_index - b.set_index)
          .map((s) => ({ reps: s.reps, weightKg: Number(s.weight_kg), durationSecs: s.duration_secs, distanceM: num(s.distance_m) })),
      })),
  };
}

/** Columns for a full session (with its exercises and sets); shared with the calendar */
export const ACTIVITY_COLUMNS =
  "id, date, type, duration_mins, intensity, notes, created_at, workout_name, distance_km, template_id, workout_exercises(exercise_id, position, note, feel, exercises(name, muscle, measure, status), workout_sets(set_index, reps, weight_kg, duration_secs, distance_m))";

// Sessions from the last `days` days, newest first
export async function getActivities(days = 366): Promise<{ activities: Activity[]; error: string | null }> {
  const user = await getUser();
  if (!user) return { activities: [], error: "Not signed in" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("activities")
    .select(ACTIVITY_COLUMNS)
    .eq("user_id", user.id)
    .gte("date", formatDate(subDays(new Date(), days)))
    .order("date", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) return { activities: [], error: error.message };
  return { activities: (data as unknown as Row[]).map(toActivity), error: null };
}

// Save a session with its exercises and sets in one transaction. Returns the id.
export async function writeWorkout(id: string | null, w: WorkoutInput): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_workout", {
    p_id: id,
    p_session: {
      date: w.date,
      type: w.type,
      duration_mins: w.durationMins,
      intensity: w.intensity,
      notes: w.notes,
      workout_name: w.workoutName,
      distance_km: w.distanceKm,
      template_id: w.templateId,
    },
    p_exercises: w.entries.map((e) => ({
      exercise_id: e.exerciseId,
      note: e.note,
      feel: e.feel,
      sets: e.sets.map((s) => ({ reps: s.reps, weight_kg: s.weightKg, duration_secs: s.durationSecs, distance_m: s.distanceM })),
    })),
  });
  if (error) throw new Error(friendly(error));
  return data as string;
}

// Delete a session (its exercises and sets cascade)
export async function deleteActivity(id: string) {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  const supabase = await createClient();
  const { error } = await supabase.from("activities").delete().eq("id", id).eq("user_id", user.id);
  if (error) throw new Error(error.message);
}

/* ------------------------------- Exercises ------------------------------- */

type ExerciseRow = {
  id: string;
  name: string;
  muscle: string | null;
  measure: string;
  equipment: string | null;
  notes: string;
  status: string;
  trying_since: string | null;
  created_at: string;
};

const EXERCISE_COLUMNS = "id, name, muscle, measure, equipment, notes, status, trying_since, created_at";

const toExercise = (r: ExerciseRow): Exercise => ({
  id: r.id,
  name: r.name,
  muscle: r.muscle,
  measure: r.measure as Measure,
  equipment: r.equipment,
  notes: r.notes ?? "",
  status: r.status as ExerciseStatus,
  tryingSince: r.trying_since,
  createdAt: r.created_at,
});

// Database errors in words the form can show
function friendly(e: { code?: string; message: string }) {
  if (e.code === "23503") return "One of the exercises no longer exists. Remove it and try again.";
  return e.message;
}

// The whole library (archived included), by name
export async function getExercises(): Promise<{ exercises: Exercise[]; error: string | null }> {
  const user = await getUser();
  if (!user) return { exercises: [], error: "Not signed in" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("exercises").select(EXERCISE_COLUMNS).eq("user_id", user.id).order("name");
  if (error) return { exercises: [], error: error.message };
  return { exercises: (data as ExerciseRow[]).map(toExercise), error: null };
}

/**
 * Create or update an exercise. Creating a name that matches an archived exercise brings that
 * one back (with its history) instead of failing; a name already in use returns an error.
 */
export async function writeExercise(id: string | null, x: ExerciseInput, today: string): Promise<{ exercise?: Exercise; error?: string }> {
  const user = await getUser();
  if (!user) return { error: "Not signed in" };
  const supabase = await createClient();

  const fields = {
    name: x.name,
    muscle: x.muscle || null,
    measure: x.measure,
    equipment: x.equipment || null,
    notes: x.notes,
    status: x.status,
    updated_at: new Date().toISOString(),
  };

  // Same name (any case) already in the library?
  const { data: same } = await supabase.from("exercises").select("id, status, trying_since").eq("user_id", user.id).ilike("name", x.name.replace(/[\\%_]/g, "\\$&"));
  const clash = (same ?? []).find((r) => r.id !== id);
  if (clash && (id || clash.status !== "archived")) return { error: `You already have an exercise called “${x.name}”.` };

  const targetId = id ?? clash?.id ?? null;
  const prev = targetId ? (same ?? []).find((r) => r.id === targetId) : null;
  const trying_since = x.status === "trying" ? ((prev?.trying_since as string | null) ?? today) : null;

  const query = targetId
    ? supabase.from("exercises").update({ ...fields, trying_since }).eq("id", targetId).eq("user_id", user.id)
    : supabase.from("exercises").insert({ ...fields, trying_since, user_id: user.id });
  const { data, error } = await query.select(EXERCISE_COLUMNS).single();
  if (error) return { error: error.code === "23505" ? `You already have an exercise called “${x.name}”.` : error.message };
  return { exercise: toExercise(data as ExerciseRow) };
}

// Move an exercise between library, Try out and archive
export async function writeExerciseStatus(id: string, status: ExerciseStatus, today: string) {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  const supabase = await createClient();
  const patch: Record<string, unknown> = { status, updated_at: new Date().toISOString() };
  if (status === "trying") patch.trying_since = today;
  const { error } = await supabase.from("exercises").update(patch).eq("id", id).eq("user_id", user.id);
  if (error) throw new Error(error.message);
}

/** Delete an exercise; one used in a workout or template is archived instead (history stays). */
export async function deleteExercise(id: string): Promise<"deleted" | "archived"> {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  const supabase = await createClient();
  const { error } = await supabase.from("exercises").delete().eq("id", id).eq("user_id", user.id);
  if (!error) return "deleted";
  if (error.code !== "23503") throw new Error(error.message);
  const { error: archiveError } = await supabase
    .from("exercises")
    .update({ status: "archived", updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id);
  if (archiveError) throw new Error(archiveError.message);
  return "archived";
}

/* ------------------------------- Templates ------------------------------- */

type TemplateRow = {
  id: string;
  name: string;
  position: number;
  template_exercises: { exercise_id: string; position: number; sets: number; reps: number | null; secs: number | null; exercises: ExerciseRef | ExerciseRef[] }[] | null;
};

// Templates in rotation order
export async function getTemplates(): Promise<WorkoutTemplate[]> {
  const user = await getUser();
  if (!user) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("workout_templates")
    .select("id, name, position, template_exercises(exercise_id, position, sets, reps, secs, exercises(name, muscle, measure, status))")
    .eq("user_id", user.id)
    .order("position")
    .order("created_at");
  return ((data ?? []) as unknown as TemplateRow[]).map((t) => ({
    id: t.id,
    name: t.name,
    position: t.position,
    exercises: [...(t.template_exercises ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((e) => ({ ...e, ex: one(e.exercises) }))
      .map((e) => ({
        exerciseId: e.exercise_id,
        name: e.ex?.name ?? "Exercise",
        measure: (e.ex?.measure ?? "weight_reps") as Measure,
        status: (e.ex?.status ?? "active") as ExerciseStatus,
        sets: e.sets,
        reps: e.reps,
        secs: e.secs,
      })),
  }));
}

// Create or update a template with its exercises (one transaction)
export async function writeTemplate(id: string | null, t: TemplateInput) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_workout_template", {
    p_id: id,
    p_name: t.name,
    p_exercises: t.exercises.map((e) => ({ exercise_id: e.exerciseId, sets: e.sets, reps: e.reps, secs: e.secs })),
  });
  if (error) throw new Error(friendly(error));
}

// Delete a template (past sessions keep their exercises; their template link is cleared)
export async function deleteTemplate(id: string) {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  const supabase = await createClient();
  const { error } = await supabase.from("workout_templates").delete().eq("id", id).eq("user_id", user.id);
  if (error) throw new Error(error.message);
}
