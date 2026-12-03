import type { Difficulty, MealType, Recipe } from "@/types/Recipies/main";

export const MEAL_TYPES: MealType[] = ["Breakfast", "Lunch", "Dinner", "Snack", "Dessert", "Drink"];
export const DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard"];

export const FILTERS = ["All recipes", "Breakfast", "Lunch", "Dinner", "Quick meals"] as const;
export type Filter = (typeof FILTERS)[number];

export function matchesFilter(r: Recipe, f: Filter) {
  if (f === "All recipes") return true;
  if (f === "Quick meals") return r.cookMinutes <= 30 && !r.needsOvernightRest;
  return r.mealType === f;
}

export function formatTime({ cookMinutes: m, needsOvernightRest }: Pick<Recipe, "cookMinutes" | "needsOvernightRest">) {
  if (needsOvernightRest) return "Overnight";
  if (m < 60) return `${m} min`;
  return m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`;
}

/** "YYYY-MM-DD" for today + offset days (server's local time). */
export function dayKey(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString("en-CA");
}

export const weekday = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("en-US", { weekday: "short" });

// Recipes without a photo get a stable colour based on their id.
const PALETTE = ["#8fa585", "#a2ae96", "#7d9473", "#99a68f", "#869a7d", "#6f8466"]; // sage shades, matches the theme

export function cover(r: Recipe) {
  const hash = [...r.id].reduce((sum, c) => sum + c.charCodeAt(0), 0);
  const url = r.imageUrl?.[0];
  return {
    backgroundColor: PALETTE[hash % PALETTE.length],
    backgroundImage: `linear-gradient(to bottom, rgba(255,255,255,0.06), rgba(0,0,0,0.45))${url ? `, url(${url})` : ""}`,
    backgroundSize: "cover",
    backgroundPosition: "center",
  };
}

/** "€12.50", or null when there's no cost. Prices are always in euros. */
export function formatCost({ estimatedCost }: Pick<Recipe, "estimatedCost">) {
  if (estimatedCost == null) return null;
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "EUR" }).format(estimatedCost);
}
/* ------------------------------ Browsing the list ------------------------------ */

export const SORTS = ["Newest", "Quickest", "Cheapest"] as const;
export type Sort = (typeof SORTS)[number];

export const PAGE_SIZE = 12; // fills 1, 2, 3 and 4 column grids evenly

/** Title, notes or any ingredient contains the query (case-insensitive). */
export function matchesQuery(r: Recipe, q: string) {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  return (
    r.title.toLowerCase().includes(s) ||
    r.notes?.toLowerCase().includes(s) ||
    r.ingredients.some((i) => i.name.toLowerCase().includes(s))
  );
}

export function sortRecipes(list: Recipe[], sort: Sort) {
  const time = (r: Recipe) => (r.needsOvernightRest ? Infinity : r.cookMinutes);
  const copy = [...list];
  if (sort === "Quickest") return copy.sort((a, b) => time(a) - time(b));
  if (sort === "Cheapest") return copy.sort((a, b) => (a.estimatedCost ?? Infinity) - (b.estimatedCost ?? Infinity));
  return copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Page numbers to show, with "…" gaps: 1 … 4 5 6 … 12 */
export function pageList(page: number, pages: number): (number | "…")[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const out: (number | "…")[] = [1];
  const from = Math.max(2, page - 1);
  const to = Math.min(pages - 1, page + 1);
  if (from > 2) out.push("…");
  for (let p = from; p <= to; p++) out.push(p);
  if (to < pages - 1) out.push("…");
  out.push(pages);
  return out;
}
