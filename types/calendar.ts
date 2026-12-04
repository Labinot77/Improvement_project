import type { TodoTask } from "@/types/Progress/progress";
import type { Activity } from "@/types/fitness";
import type { SleepEntry } from "@/types/sleep";
import type { JournalEntry } from "@/types/journal";
import type { Lesson } from "@/types/lessons";
import type { RoutineChecks, RoutineItem } from "@/types/Routine/routine";

/** Calendar categories (filters, colours, legend) */
/** Calendar categories: tasks, weekly non-negotiables, birthdays & occasions, and the other sections */
export type CalendarKind = "task" | "habit" | "occasion" | "activity" | "sleep" | "journal" | "lesson";

export type OccasionKind = "birthday" | "anniversary" | "holiday" | "other";

/** A date to remember (occasions table). Yearly ones repeat every year from one row. */
export interface Occasion {
  id: string;
  title: string;
  description: string;
  kind: OccasionKind;
  month: number; // 1-12
  day: number; // 1-31 (Feb 29 shows on Feb 28 in non-leap years)
  year: number | null; // known year (birth year, wedding year…), optional for yearly ones
  yearly: boolean;
}

export type OccasionInput = Omit<Occasion, "id">;

/** Everything the calendar shows for a date range, straight from each section's own tables */
export interface CalendarData {
  from: string;
  to: string;
  tasks: TodoTask[];
  activities: Activity[];
  sleep: SleepEntry[];
  journal: JournalEntry[];
  lessons: Lesson[];
  occasions: Occasion[];
  routine: { items: RoutineItem[]; checks: RoutineChecks }; // weekly non-negotiables (repeat by weekday)
  error: string | null;
}

/** One thing on one day, as drawn in the grid / timeline / agenda (a view of a source record, not a copy) */
export interface CalendarItem {
  key: string; // unique per occurrence
  kind: CalendarKind;
  id: string; // source record id
  date: string;
  title: string;
  /** "HH:MM" when the record has a real time */
  start?: string;
  end?: string;
  /** Tasks / habits */
  done?: boolean;
  /** 1 high · 2 medium · 3 low (tasks) */
  priority?: number | null;
  /** Small secondary text, e.g. "45m · 5 km" */
  meta?: string;
  /** Can be dragged to another date */
  movable?: boolean;
  /** Weekly habit (repeats every week) */
  repeats?: boolean;
  /** Occasion type + "Turns 30" / "5 years" when the year is known */
  occasion?: OccasionKind;
  /** Multi-day task: which part of the span this day is */
  span?: "start" | "middle" | "end";
  /** Weekly non-negotiable from To-do */
  habit?: boolean;
}
