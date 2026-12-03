import type { CalendarKind } from "@/types/calendar";

// Category look: colours are theme tokens (globals.css --cal-*), tuned for both themes
export const KIND_META: Record<CalendarKind, { label: string; plural: string; color: string }> = {
  task: { label: "To-do", plural: "To-dos", color: "var(--cal-task)" },
  activity: { label: "Physical Activity", plural: "Workouts", color: "var(--cal-activity)" },
  sleep: { label: "Sleep", plural: "Sleep", color: "var(--cal-sleep)" },
  journal: { label: "Journal", plural: "Journal entries", color: "var(--cal-journal)" },
  lesson: { label: "Lessons Learned", plural: "Lessons", color: "var(--cal-lesson)" },
  event: { label: "Events", plural: "Events", color: "var(--cal-event)" },
};

export const KINDS = Object.keys(KIND_META) as CalendarKind[];

export const PRIORITY_META: Record<number, { label: string; short: string }> = {
  1: { label: "High", short: "!!!" },
  2: { label: "Medium", short: "!!" },
  3: { label: "Low", short: "!" },
};

export type CalendarView = "month" | "week" | "day" | "agenda";
export const VIEWS: { id: CalendarView; label: string; key: string }[] = [
  { id: "month", label: "Month", key: "m" },
  { id: "week", label: "Week", key: "w" },
  { id: "day", label: "Day", key: "d" },
  { id: "agenda", label: "Agenda", key: "a" },
];

/** Timeline: one hour in px (week/day views) and drag snapping in minutes */
export const HOUR_PX = 48;
export const SNAP_MINS = 15;
