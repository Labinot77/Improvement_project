import type { CalendarKind, OccasionKind } from "@/types/calendar";

// Category look: colours are theme tokens (globals.css --cal-*), tuned for both themes
export const KIND_META: Record<CalendarKind, { label: string; plural: string; color: string }> = {
  task: { label: "To-do", plural: "Tasks", color: "var(--cal-task)" },
  habit: { label: "Non-negotiables", plural: "Non-negotiables", color: "var(--cal-habit)" },
  trade: { label: "Trading", plural: "Trades", color: "var(--trade-accent)" },
  occasion: { label: "Birthdays & occasions", plural: "Occasions", color: "var(--cal-occasion)" },
  activity: { label: "Physical Activity", plural: "Workouts", color: "var(--cal-activity)" },
  sleep: { label: "Sleep", plural: "Sleep", color: "var(--cal-sleep)" },
  journal: { label: "Journal", plural: "Journal entries", color: "var(--cal-journal)" },
  lesson: { label: "Lessons Learned", plural: "Lessons", color: "var(--cal-lesson)" },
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

export const OCCASION_META: Record<OccasionKind, { label: string; icon: string }> = {
  birthday: { label: "Birthday", icon: "🎂" },
  anniversary: { label: "Anniversary", icon: "💍" },
  holiday: { label: "Holiday", icon: "🎉" },
  other: { label: "Special day", icon: "⭐" },
};
export const OCCASION_KINDS = Object.keys(OCCASION_META) as OccasionKind[];
