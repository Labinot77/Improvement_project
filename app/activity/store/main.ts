import "server-only";
import { subDays } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/user/getUser_server";
import { formatDate } from "@/lib/mics/date";
import type {
  Activity,
  ActivityType,
  CardioType,
  IntensityLevel,
  TemplateExercise,
  WorkoutInput,
  WorkoutTemplate,
} from "@/types/fitness";

// Tables: activities (one row per session), workout_sets (lifts), workout_templates (program)

type SetRow = { exercise: string; set_index: number; reps: number; weight_kg: number | string };
type Row = {
  id: string;
  date: string;
  type: string;
  duration_mins: number;
  intensity: number | null;
  notes: string | null;
  created_at: string;
  workout_name: string | null;
  cardio_type: string | null;
  cardio_mins: number | null;
  distance_km: number | string | null;
  workout_sets: SetRow[] | null;
};

// DB row -> Activity (sets in logged order)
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
    cardioType: r.cardio_type as CardioType | null,
    cardioMins: r.cardio_mins,
    distanceKm: r.distance_km === null ? null : Number(r.distance_km),
    sets: (r.workout_sets ?? [])
      .map((s) => ({ exercise: s.exercise, setIndex: s.set_index, reps: s.reps, weightKg: Number(s.weight_kg) }))
      .sort((a, b) => a.setIndex - b.setIndex),
  };
}

// Sessions (with their sets) from the last `days` days, newest first
/** Columns for a full session (with its sets); shared with the calendar */
export const ACTIVITY_COLUMNS =
  "id, date, type, duration_mins, intensity, notes, created_at, workout_name, cardio_type, cardio_mins, distance_km, workout_sets(exercise, set_index, reps, weight_kg)";

export async function getActivities(days = 182): Promise<{ activities: Activity[]; error: string | null }> {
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
  return { activities: (data as Row[]).map(toActivity), error: null };
}

// Columns for a session row (gym sessions keep cardio in cardio_*; other types use distance_km directly)
function rowFor(w: WorkoutInput) {
  const type = w.type ?? "Gym";
  const gym = type === "Gym";
  return {
    date: w.date,
    type,
    duration_mins: w.durationMins,
    intensity: w.intensity,
    notes: w.notes,
    workout_name: w.workoutName || null,
    cardio_type: gym ? (w.cardio?.type ?? null) : null,
    cardio_mins: gym ? (w.cardio?.mins ?? null) : null,
    distance_km: gym ? (w.cardio?.distanceKm ?? null) : (w.distanceKm ?? null),
  };
}

function setRows(userId: string, activityId: string, w: WorkoutInput) {
  if ((w.type ?? "Gym") !== "Gym") return [];
  let index = 0;
  return w.exercises.flatMap((ex) =>
    ex.sets.map((s) => ({
      user_id: userId,
      activity_id: activityId,
      exercise: ex.name,
      set_index: index++,
      reps: s.reps,
      weight_kg: s.weightKg,
    })),
  );
}

// Insert a session and its sets (the session is removed again if the sets fail). Returns the new id.
export async function insertWorkout(w: WorkoutInput): Promise<string> {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("activities")
    .insert({ user_id: user.id, ...rowFor(w) })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  const sets = setRows(user.id, data.id, w);
  if (sets.length) {
    const { error: setError } = await supabase.from("workout_sets").insert(sets);
    if (setError) {
      await supabase.from("activities").delete().eq("id", data.id);
      throw new Error(setError.message);
    }
  }
  return data.id as string;
}

// Update a session in place. New sets are written before the old ones are removed,
// so a failure never leaves the session without its sets.
export async function updateWorkout(id: string, w: WorkoutInput) {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  const supabase = await createClient();

  const { data: updated, error } = await supabase
    .from("activities")
    .update(rowFor(w))
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id");
  if (error) throw new Error(error.message);
  if (!updated?.length) throw new Error("That workout no longer exists");

  const { data: old, error: oldError } = await supabase.from("workout_sets").select("id").eq("activity_id", id).eq("user_id", user.id);
  if (oldError) throw new Error(oldError.message);

  const sets = setRows(user.id, id, w);
  if (sets.length) {
    const { error: setError } = await supabase.from("workout_sets").insert(sets);
    if (setError) throw new Error(setError.message);
  }
  const oldIds = (old ?? []).map((r) => r.id as string);
  if (oldIds.length) {
    const { error: delError } = await supabase.from("workout_sets").delete().in("id", oldIds).eq("user_id", user.id);
    if (delError) throw new Error(delError.message);
  }
}

// Delete a session (its sets cascade)
export async function deleteActivity(id: string) {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  const supabase = await createClient();
  const { error } = await supabase.from("activities").delete().eq("id", id).eq("user_id", user.id);
  if (error) throw new Error(error.message);
}

// The user's program, in rotation order
export async function getTemplates(): Promise<WorkoutTemplate[]> {
  const user = await getUser();
  if (!user) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("workout_templates")
    .select("id, name, position, exercises")
    .eq("user_id", user.id)
    .order("position")
    .order("created_at");
  return (data ?? []).map((t) => ({
    id: t.id as string,
    name: t.name as string,
    position: t.position as number,
    exercises: (t.exercises ?? []) as TemplateExercise[],
  }));
}

// Create or update a program day
export async function writeTemplate(id: string | null, t: { name: string; exercises: TemplateExercise[] }) {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  const supabase = await createClient();
  if (id) {
    const { error } = await supabase.from("workout_templates").update(t).eq("id", id).eq("user_id", user.id);
    if (error) throw new Error(error.message);
    return;
  }
  const { count } = await supabase
    .from("workout_templates")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);
  const { error } = await supabase.from("workout_templates").insert({ ...t, user_id: user.id, position: count ?? 0 });
  if (error) throw new Error(error.message);
}

// Delete a program day
export async function deleteTemplate(id: string) {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  const supabase = await createClient();
  const { error } = await supabase.from("workout_templates").delete().eq("id", id).eq("user_id", user.id);
  if (error) throw new Error(error.message);
}
