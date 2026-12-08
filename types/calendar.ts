import type { TodoTask } from "@/types/Progress/progress";
import type { Activity } from "@/types/fitness";
import type { SleepEntry } from "@/types/sleep";
import type { JournalEntry } from "@/types/journal";
import type { Lesson } from "@/types/lessons";
import type { Trade, TradeConfig, TradeWorkspace } from "@/types/trading";

/**
 * Calendar categories (filters, colours, legend): tasks, non-negotiables (tasks marked as must-dos;
 * "habit" is their kind here), trades, birthdays & occasions, and the other sections
 */
export type CalendarKind = "task" | "habit" | "trade" | "occasion" | "activity" | "sleep" | "journal" | "lesson";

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
  /** The active trading workspace's trades in the range (null when they couldn't be loaded) */
  trading: CalendarTrading | null;
  error: string | null;
}

/** Trades for the calendar: only the active workspace's, never mixed */
export interface CalendarTrading {
  workspace: TradeWorkspace;
  workspaces: TradeWorkspace[];
  config: TradeConfig;
  trades: Trade[];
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
  /** Part of a recurring task */
  repeats?: boolean;
  /** Occasion type + "Turns 30" / "5 years" when the year is known */
  occasion?: OccasionKind;
  /** Multi-day task: which part of the span this day is */
  span?: "start" | "middle" | "end";
  /** A non-negotiable task (must-do) */
  habit?: boolean;
  /** Trades: the day's net result in R (one summary item per day) */
  netR?: number;
}
