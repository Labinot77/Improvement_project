import { format } from "date-fns"

// Date -> "YYYY-MM-DD"
export function formatDate(date: Date): string {
  return format(date, "yyyy-MM-dd"); 
}

// Today as "YYYY-MM-DD"
export function today(): string {
  return formatDate(new Date());
}

/**
 * A real calendar date as "YYYY-MM-DD". Stricter than Date.parse, which accepts "2026-02-31"
 * (rolling it to 3 March), so impossible dates are refused here instead of failing in the database.
 */
export function isISODate(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
