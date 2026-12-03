import type { TodoTask } from "@/types/Progress/progress";
import type { Activity } from "@/types/fitness";
import type { SleepEntry } from "@/types/sleep";
import type { JournalEntry } from "@/types/journal";
import type { Lesson } from "@/types/lessons";
import type { RoutineChecks, RoutineItem } from "@/types/Routine/routine";

/** Calendar categories (filters, colours, legend) */
export type CalendarKind = "task" | "activity" | "sleep" | "journal" | "lesson";

/** Everything the calendar shows for a date range, straight from each section's own tables */
export interface CalendarData {
  from: string;
  to: string;
  tasks: TodoTask[];
  activities: Activity[];
  sleep: SleepEntry[];
  journal: JournalEntry[];
  lessons: Lesson[];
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
  /** Multi-day task: which part of the span this day is */
  span?: "start" | "middle" | "end";
  /** Weekly non-negotiable from To-do */
  habit?: boolean;
}
