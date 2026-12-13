// "Gym" sessions hold exercises from the user's library; the other types are simple sessions
export type ActivityType =
  | "Gym"
  | "Martial Arts"
  | "Running"
  | "Cycling"
  | "Swimming"
  | "Yoga"
  | "Other";

export type IntensityLevel = 1 | 2 | 3 | 4 | 5;

/** How an exercise is measured, which decides the fields of each set */
export type Measure = "weight_reps" | "reps" | "time" | "distance_time";

/** active: in your library · trying: being tested (Try out tab) · archived: hidden, history kept */
export type ExerciseStatus = "active" | "trying" | "archived";

/** One exercise in the user's own library (table `exercises`) */
export interface Exercise {
  id: string;
  name: string;
  muscle: string | null;
  measure: Measure;
  equipment: string | null;
  notes: string;
  status: ExerciseStatus;
  /** When it went into Try out ("YYYY-MM-DD") */
  tryingSince: string | null;
  createdAt: string;
}

/** One set. Which fields are filled depends on the exercise's measure. */
export interface WorkoutSet {
  reps: number | null;
  weightKg: number;
  durationSecs: number | null;
  distanceM: number | null;
}

/** An exercise as done in one session (table `workout_exercises` + its sets) */
export interface WorkoutEntry {
  exerciseId: string;
  name: string;
  muscle: string | null;
  measure: Measure;
  status: ExerciseStatus;
  note: string;
  /** 1–5 "how it felt", asked for exercises you're trying */
  feel: number | null;
  sets: WorkoutSet[];
}

export interface Activity {
  id: string;
  date: string; // "YYYY-MM-DD"
  type: ActivityType;
  durationMins: number;
  intensity: IntensityLevel;
  notes: string;
  createdAt: string;
  workoutName: string | null;
  distanceKm: number | null;
  /** The template the session was started from */
  templateId: string | null;
  entries: WorkoutEntry[];
}

/** One exercise in a template, with its target */
export interface TemplateExercise {
  exerciseId: string;
  name: string;
  measure: Measure;
  status: ExerciseStatus;
  sets: number;
  reps: number | null;
  secs: number | null;
}

/** A workout you repeat (Push, Pull, Legs…) */
export interface WorkoutTemplate {
  id: string;
  name: string;
  position: number;
  exercises: TemplateExercise[];
}

/** Most recent sets per exercise id, to show "last time" while logging */
export type LastSets = Record<string, WorkoutSet[]>;

/** What the workout logger sends */
export interface WorkoutInput {
  type: ActivityType;
  date: string;
  workoutName: string;
  durationMins: number;
  intensity: IntensityLevel;
  notes: string;
  /** Running / cycling / swimming sessions */
  distanceKm: number | null;
  templateId: string | null;
  entries: { exerciseId: string; note: string; feel: number | null; sets: WorkoutSet[] }[];
}

/** What the exercise form sends */
export interface ExerciseInput {
  name: string;
  muscle: string;
  measure: Measure;
  equipment: string;
  notes: string;
  status: ExerciseStatus;
}

/** What the template form sends */
export interface TemplateInput {
  name: string;
  exercises: { exerciseId: string; sets: number; reps: number | null; secs: number | null }[];
}
