import { C } from "@/lib/color";
import type { MealType, Difficulty } from "../types/Recipies/main";

export const ACCENT = "rgba(245,158,11,0.2)"; // amber, matches Trading/Breakfast accent

export const MEAL_META: Record<MealType, { color: string; icon: string }> = {
  Breakfast: { color: C.tone2, icon: "🍳" },
  Lunch:     { color: C.brand, icon: "🥪" },
  Dinner:    { color: C.tone3, icon: "🍽️" },
  Snack:     { color: C.tone5, icon: "🥨" },
  Dessert:   { color: C.tone4, icon: "🍰" },
  Drink:     { color: C.tone3, icon: "🥤" },
};

export const DIFFICULTY_META: Record<Difficulty, { label: string; color: string }> = {
  easy:   { label: "Easy",   color: C.brandText },
  medium: { label: "Medium", color: C.tone2 },
  hard:   { label: "Hard",   color: C.tone4 },
};

export const ALL_MEAL_TYPES: MealType[] = [
  "Breakfast", "Lunch", "Dinner", "Snack", "Dessert", "Drink",
];

export const ALL_DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard"];