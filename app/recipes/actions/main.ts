
"use server";

import { revalidatePath } from "next/cache";
import type { RecipeFormValues, RecipeImageChange } from "@/types/Recipies/main";
import { clearRecipeImage, removeRecipe, setRecipeImage, upsertRecipe } from "@/app/recipes/store/main";
import { ALL_DIFFICULTIES, ALL_MEAL_TYPES } from "@/constants/recipes";
import { isISODate } from "@/lib/mics/date";

// Recipes, and the Overview (its "recent recipes" card)
function refresh() {
  revalidatePath("/recipes");
  revalidatePath("/main");
}

/** A whole number in range, or null when left empty; undefined = invalid */
function num(v: unknown, min: number, max: number, decimals = false): number | null | undefined {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max || (!decimals && !Number.isInteger(n))) return undefined;
  return n;
}

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

// Validate and save a recipe, then apply the photo change (if any)
export async function saveRecipe(id: string, v: RecipeFormValues, image: RecipeImageChange = null) {
  if (!/^[\w-]{1,64}$/.test(String(id))) return { error: "Invalid recipe id." };

  // Check the photo before writing anything
  const file = image instanceof FormData ? image.get("file") : null;
  if (image instanceof FormData) {
    if (!(file instanceof File) || !file.size) return { error: "Choose an image file." };
    if (!IMAGE_TYPES.includes(file.type)) return { error: "Use a JPG, PNG or WebP image." };
    if (file.size > MAX_IMAGE_BYTES) return { error: "Image must be 5 MB or smaller." };
  }

  if (!v.title.trim()) {
    return { error: "Enter a recipe name." };
  }
  if (!ALL_MEAL_TYPES.includes(v.mealType)) return { error: "Pick a meal type." };
  if (!ALL_DIFFICULTIES.includes(v.difficulty)) return { error: "Pick a difficulty." };
  const cookMinutes = num(v.cookMinutes, 0, 10000) ?? 0; // empty = 0, as before
  if (cookMinutes === undefined) return { error: "Enter the cooking time in whole minutes." };
  const servings = num(v.servings, 1, 100);
  if (servings === undefined) return { error: "Servings must be a whole number from 1 to 100." };
  const estimatedCost = num(v.estimatedCost, 0, 100000, true);
  if (estimatedCost === undefined) return { error: "Enter the cost as a number." };
  if (!isISODate(v.date)) return { error: "Pick a valid date." };

  try {
    await upsertRecipe(id, {
      title: v.title.trim().slice(0, 200),
      notes: v.notes,
      mealType: v.mealType,
      difficulty: v.difficulty,
      ingredients: Array.isArray(v.ingredients) ? v.ingredients : [],
      cookMinutes,
      needsOvernightRest: !!v.needsOvernightRest,
      servings,
      date: v.date,
      estimatedCost,
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't save the recipe." };
  }

  // Recipe is saved; a failed upload is reported but doesn't undo it
  try {
    if (file instanceof File) await setRecipeImage(id, file);
    if (image === "remove") await clearRecipeImage(id);
  } catch (e) {
    refresh();
    return { error: `Recipe saved, but the photo failed: ${e instanceof Error ? e.message : "unknown error"}` };
  }

  refresh();
  return {};
}

export async function deleteRecipe(id: string): Promise<{ error?: string }> {
  if (!/^[\w-]{1,64}$/.test(String(id))) return { error: "Invalid recipe id." };
 
  const failure = await removeRecipe(id).then(() => null, (e: Error) => e.message);
  if (failure) return { error: failure };
 
  refresh();
  return {};
}