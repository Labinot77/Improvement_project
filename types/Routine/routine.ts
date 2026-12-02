// A non-negotiable that repeats on one weekday (0 = Monday … 6 = Sunday)
export interface RoutineItem {
  id: string;
  weekday: number;
  title: string;
  position: number;
}

// item id -> dates ("YYYY-MM-DD") it was done
export type RoutineChecks = Record<string, string[]>;
