import { C } from "@/lib/color";
import type { MealType, Difficulty } from "../types/Recipies/main";

export const ACCENT = "rgba(245,158,11,0.2)"; // amber, matches Trading/Breakfast accent

export const MEAL_META: Record<MealType, { color: string; icon: string }> = {
  Breakfast: { color: C.sand, icon: "🍳" },
  Lunch:     { color: C.sage, icon: "🥪" },
  Dinner:    { color: C.slate, icon: "🍽️" },
  Snack:     { color: C.stone, icon: "🥨" },
  Dessert:   { color: C.clay, icon: "🍰" },
  Drink:     { color: C.slate, icon: "🥤" },
};

export const DIFFICULTY_META: Record<Difficulty, { label: string; color: string }> = {
  easy:   { label: "Easy",   color: C.sageText },
  medium: { label: "Medium", color: C.sand },
  hard:   { label: "Hard",   color: C.clay },
};

export const ALL_MEAL_TYPES: MealType[] = [
  "Breakfast", "Lunch", "Dinner", "Snack", "Dessert", "Drink",
];

export const ALL_DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard"];