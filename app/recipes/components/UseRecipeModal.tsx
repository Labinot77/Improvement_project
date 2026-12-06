import { deleteRecipe, saveRecipe } from "@/app/recipes/actions/main";
import { useModal } from "@/providers/Modalprovider";
import { keepScroll } from "@/lib/keepScroll";
import type { Recipe, RecipeFormValues, RecipeImageChange } from "@/types/Recipies/main";
import { toast } from "@/lib/toast";

// Same handlers for the form and the preview. Thrown errors are shown by the modals.
async function onSave(id: string, values: RecipeFormValues, image?: RecipeImageChange) {
  const res = await keepScroll(() => saveRecipe(id, values, image ?? null));
  if (res.error) throw new Error(res.error);
  toast.success(`“${values.title}” saved`);
}

async function onDelete(id: string) {
  const res = await keepScroll(() => deleteRecipe(id));
  if (res.error) throw new Error(res.error);
}

export function useRecipeModals() {
  const { open } = useModal();
  return {
    openForm: (recipe?: Recipe) => open("recipe_form", { recipe, onSave }),
    openPreview: (recipe: Recipe) => open("recipe_preview", { recipe, onSave, onDelete }),
    confirmDelete: (recipe: Recipe) =>
      open("confirm", {
        title: "Delete recipe",
        itemName: recipe.title,
        confirmLabel: "Delete",
        onConfirm: () => onDelete(recipe.id),
      }),
  };
}