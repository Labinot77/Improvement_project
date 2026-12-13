import { C, CATEGORY_TONES } from "@/lib/color";
import type { ActivityType, ExerciseStatus, IntensityLevel, Measure } from "@/types/fitness";

export const WEEKLY_GOAL = 5; // sessions per week

export const ACTIVITY_META: Record<ActivityType, { icon: string; color: string }> = {
  "Gym":          { icon: "🏋️", color: C.brand },
  "Martial Arts": { icon: "🥋", color: C.tone4 },
  "Running":      { icon: "🏃", color: C.tone2 },
  "Cycling":      { icon: "🚴", color: C.tone3 },
  "Swimming":     { icon: "🏊", color: C.tone3 },
  "Yoga":         { icon: "🧘", color: C.brand },
  "Other":        { icon: "⚡", color: C.tone5 },
};

export const INTENSITY_META: Record<IntensityLevel, { label: string; color: string }> = {
  1: { label: "Easy",     color: C.tone5 },
  2: { label: "Light",    color: C.brand },
  3: { label: "Moderate", color: C.tone2 },
  4: { label: "Hard",     color: C.tone4 },
  5: { label: "Max",      color: C.danger },
};

export const ALL_ACTIVITY_TYPES: ActivityType[] = [
  "Gym", "Martial Arts", "Running", "Cycling", "Swimming", "Yoga", "Other",
];

/** Session types other than a gym workout ("Log other activity") */
export const OTHER_TYPES: ActivityType[] = ["Running", "Cycling", "Swimming", "Martial Arts", "Yoga", "Other"];

export const ALL_INTENSITIES: IntensityLevel[] = [1, 2, 3, 4, 5];

export const DISTANCE_TYPES: ActivityType[] = ["Running", "Cycling", "Swimming"];

// Page accent
export const ACTIVITY_COLOR = C.brand;

// Weeks shown in the volume chart
export const VOLUME_WEEKS = 12;

// Hard sets per muscle per week that most programs aim for
export const SET_TARGET = { min: 10, max: 20 };

/** How an exercise can be measured, in the order the form offers them */
export const MEASURES: { id: Measure; label: string; hint: string }[] = [
  { id: "weight_reps", label: "Weight × reps", hint: "Bench press, squat, curls" },
  { id: "reps", label: "Reps", hint: "Pull-ups, push-ups, dips" },
  { id: "time", label: "Time", hint: "Plank, dead hang, wall sit" },
  { id: "distance_time", label: "Distance + time", hint: "Rowing, treadmill, bike" },
];

export const MEASURE_LABEL: Record<Measure, string> = Object.fromEntries(MEASURES.map((m) => [m.id, m.label])) as Record<Measure, string>;

export const STATUS_LABEL: Record<ExerciseStatus, string> = { active: "In library", trying: "Trying", archived: "Archived" };

/**
 * Typing suggestions only: muscle and equipment are free text, and your own values
 * are offered first. No exercises are built in; you create every one.
 */
export const MUSCLE_SUGGESTIONS = ["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Legs", "Glutes", "Core", "Full body", "Cardio"];
export const EQUIPMENT_SUGGESTIONS = ["Barbell", "Dumbbell", "Machine", "Cable", "Bodyweight", "Kettlebell", "Band"];

/** "How did it feel?" for exercises you're trying */
export const FEEL_LABEL: Record<number, string> = { 1: "Bad", 2: "Meh", 3: "Okay", 4: "Good", 5: "Great" };

/** A stable colour per muscle name (from the category palette) */
export function muscleColor(name: string) {
  let h = 0;
  for (const ch of name.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CATEGORY_TONES[h % CATEGORY_TONES.length];
}

/** Tabs of the Physical Activity page, in order */
export const ACTIVITY_TABS = [
  { id: "train", label: "Train" },
  { id: "exercises", label: "Exercises" },
  { id: "try", label: "Try out" },
  { id: "progress", label: "Progress" },
  { id: "history", label: "History" },
] as const;
export type ActivityTab = (typeof ACTIVITY_TABS)[number]["id"];
