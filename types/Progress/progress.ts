import type { Recurrence } from "@/lib/recurrence";

/**
 * When to remind about a task: some minutes before its start time (0 = at the start), or at a
 * time of day, optionally some days before (for tasks without a time, or a custom moment).
 */
export type TaskReminder = { offset: number } | { time: string; daysBefore: number };

/**
 * A task, or one occurrence of a recurring task (one unified model: non-negotiables are tasks
 * with nonNegotiable set). Each occurrence has its own completion.
 */
export interface TodoTask {
  /**
   * The row's id, or "s:<seriesId>:<YYYY-MM-DD>" for an occurrence of a recurring task that has no
   * row of its own yet (it gets one when it's completed, edited on its own or deleted on its own)
   */
  id: string;
  title: string;
  description: string;
  category: string;
  completed: boolean;
  date: string; // YYYY-MM-DD
  /** 1 high · 2 medium · 3 low (optional) */
  priority?: number | null;
  /** All-day unless a start time is set (the end time is optional) */
  allDay?: boolean;
  startTime?: string | null; // "HH:MM"
  endTime?: string | null; // "HH:MM"
  /** Last day for tasks spanning several days (null = same day as `date`) */
  endDate?: string | null;
  /** A must-do. Shown with its own mark; otherwise a normal task. */
  nonNegotiable?: boolean;
  reminder?: TaskReminder | null;
  /** Recurring tasks: the series, its rule and which occurrence this is */
  seriesId?: string | null;
  occurrenceDate?: string | null;
  recurrence?: Recurrence | null;
  /** This occurrence was edited on its own (it no longer follows the series' changes) */
  detached?: boolean;
}

/** Deleting a recurring task: only this occurrence, this and every later one, or all of it */
export type DeleteScope = "occurrence" | "following" | "series";

/** A recurring task's definition (the "All tasks" view lists these once each) */
export interface TaskSeries {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: number | null;
  nonNegotiable: boolean;
  allDay: boolean;
  startTime: string | null;
  endTime: string | null;
  reminder: TaskReminder | null;
  recurrence: Recurrence;
  /** Next occurrence from today (null when it has ended) */
  next: string | null;
}

// --- Insights (Progress page analytics) ---

export interface DayStatTask {
  title: string;
  category: string;
  completed: boolean;
}

export interface DayStat {
  date: string; // YYYY-MM-DD
  total: number;
  done: number;
  tasks: DayStatTask[];
}

export interface CategoryStat {
  name: string;
  done: number;
  total: number;
}

export interface WeekdayStat {
  label: string; // Mon..Sun
  rate: number; // 0-100
  days: number; // active days sampled
}

export interface ProgressStats {
  days: DayStat[]; // heatmap window, Monday-aligned, ends today
  streak: number;
  bestStreak: number;
  weekRate: number; // 0-100, last 7 days
  prevWeekRate: number; // 0-100, the 7 days before
  momentum: number; // 0-100, smoothed daily completion
  momentumDelta: number; // vs 7 days ago
  completed30: number;
  categories: CategoryStat[];
  weekdays: WeekdayStat[];
  insights: string[];
}
