import { C } from "@/lib/color";
import type { ActivityType, CardioType, IntensityLevel } from "@/types/fitness";

export const ACCENT = "color-mix(in oklab, var(--primary) 22%, transparent)";

export const WEEKLY_GOAL = 5; // sessions per week

export const ACTIVITY_META: Record<ActivityType, { icon: string; color: string }> = {
  "Gym":          { icon: "🏋️", color: C.sage },
  "Martial Arts": { icon: "🥋", color: C.clay },
  "Running":      { icon: "🏃", color: C.sand },
  "Cycling":      { icon: "🚴", color: C.slate },
  "Swimming":     { icon: "🏊", color: C.slate },
  "Yoga":         { icon: "🧘", color: C.sage },
  "Other":        { icon: "⚡", color: C.stone },
};

export const INTENSITY_META: Record<IntensityLevel, { label: string; color: string }> = {
  1: { label: "Easy",     color: C.stone },
  2: { label: "Light",    color: C.sage },
  3: { label: "Moderate", color: C.sand },
  4: { label: "Hard",     color: C.clay },
  5: { label: "Max",      color: C.danger },
};

export const ALL_ACTIVITY_TYPES: ActivityType[] = [
  "Gym", "Martial Arts", "Running", "Cycling", "Swimming", "Yoga", "Other",
];

export const ALL_INTENSITIES: IntensityLevel[] = [1, 2, 3, 4, 5];
// --- Activity page ---

// Page accent (warm red/orange)
export const ACTIVITY_COLOR = C.sage;


// Acute:chronic load zones (upper bounds)
export const LOAD_ZONES = [
  { max: 0.8, label: "Detraining", tip: "Load is well below your usual. Add a session.", color: C.slate },
  { max: 1.3, label: "Sweet spot", tip: "Training in line with what you're used to.", color: C.sage },
  { max: 1.5, label: "Pushing", tip: "Ramping up fast. Watch recovery.", color: C.sand },
  { max: Infinity, label: "Spike", tip: "A big jump over your norm. Injury risk rises here.", color: C.clay },
] as const;

// --- Gym ---

export const CARDIO_TYPES: CardioType[] = ["Running", "Cycling", "Stairs", "Rowing", "Elliptical"];

export const CARDIO_META: Record<CardioType, { icon: string; color: string }> = {
  Running:    { icon: "🏃", color: C.sand },
  Cycling:    { icon: "🚴", color: C.sage },
  Stairs:     { icon: "🪜", color: C.clay },
  Rowing:     { icon: "🚣", color: C.slate },
  Elliptical: { icon: "⚙️", color: C.stone },
};

// Weeks shown in the volume chart
export const VOLUME_WEEKS = 12;

// Hard sets per muscle per week that most programs aim for
export const SET_TARGET = { min: 10, max: 20 };

// Muscle groups, matched by whole words in the exercise name (first match wins)
export const MUSCLES: { name: string; color: string; keywords: string[] }[] = [
  { name: "Chest", color: C.sage, keywords: ["bench", "chest", "fly", "pec", "push-up", "pushup", "dip"] },
  { name: "Back", color: C.slate, keywords: ["row", "pull", "lat", "deadlift", "chin", "shrug"] },
  { name: "Core", color: C.stone, keywords: ["plank", "crunch", "ab", "core", "sit-up", "situp", "leg raise"] },
  { name: "Legs", color: C.sand, keywords: ["squat", "leg", "lunge", "calf", "hamstring", "quad", "glute", "hip thrust", "rdl"] },
  { name: "Shoulders", color: C.clay, keywords: ["overhead", "shoulder", "lateral", "military", "ohp", "delt", "face pull"] },
  { name: "Arms", color: C.sageText, keywords: ["curl", "tricep", "extension", "skull", "pushdown", "hammer"] },
];

// Starter suggestions for the exercise field
export const COMMON_EXERCISES = [
  "Bench press", "Incline dumbbell press", "Overhead press", "Lateral raise", "Tricep pushdown",
  "Pull-up", "Barbell row", "Lat pulldown", "Face pull", "Bicep curl",
  "Squat", "Romanian deadlift", "Deadlift", "Leg press", "Leg curl", "Calf raise", "Plank",
];
