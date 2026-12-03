"use client";

import { Pencil, Trash2, Utensils } from "lucide-react";
import { useModal } from "@/providers/Modalprovider";
import { ModalBody, ModalButton, ModalFooter, ModalHeader } from "@/app/components/Modal";
import { cover, formatCost, formatTime } from "@/app/recipes/data/main";
import type { Recipe, RecipeFormValues, RecipeImageChange } from "@/types/Recipies/main";

// Content only: the provider wraps it in <Modal>.
interface RecipePreviewModalProps {
  recipe: Recipe;
  onSave: (id: string, values: RecipeFormValues, image?: RecipeImageChange) => void | Promise<void>;
  onDelete: (id: string) => void | Promise<void>;
  onOpenChange: (open: boolean) => void;
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl border border-border bg-foreground/[0.03] p-3 text-center">
      <p className="text-sm font-semibold capitalize">{value}</p>
      <p className="mt-1 text-2xs tracking-[.12em] text-foreground/60">{label}</p>
    </div>
  );
}

export function RecipePreviewModal({ recipe, onSave, onDelete, onOpenChange }: RecipePreviewModalProps) {
  const { open } = useModal();

  // The form opens on top of this preview; after saving, the preview closes too (it would be stale)
  function edit() {
    open("recipe_form", {
      recipe,
      onSave: async (...args: Parameters<typeof onSave>) => {
        await onSave(...args);
        onOpenChange(false);
      },
    });
  }

  function remove() {
    open("confirm", {
      title: "Delete recipe?",
      description: "This can't be undone.",
      itemName: recipe.title,
      confirmLabel: "Delete",
      destructive: true,
      onConfirm: async () => {
        await onDelete(recipe.id);
        onOpenChange(false); // the confirm closes itself; this closes the preview, nothing underneath
      },
    });
  }

  const meta = [
    recipe.mealType,
    recipe.difficulty[0].toUpperCase() + recipe.difficulty.slice(1),
    recipe.needsOvernightRest ? "needs an overnight rest" : `ready in ${formatTime(recipe)}`,
  ].join(" · ");

  return (
    <>
      <ModalHeader icon={<Utensils />} color="var(--primary)" title={recipe.title} subtitle={meta} />

      <ModalBody className="space-y-0 p-0">
        {/* Cover */}
        <div className="relative h-56 overflow-hidden" style={cover(recipe)}>
          {!recipe.imageUrl?.[0] && (
            <div className="grid h-full place-items-center">
              <Utensils className="h-12 w-12 text-foreground/60" aria-hidden />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-card via-transparent to-transparent" />
          <div className="absolute bottom-5 left-5">
            <span className="rounded-md border border-border bg-black/35 px-3 py-1.5 text-2xs text-white/85 backdrop-blur-md">
              {recipe.mealType}
            </span>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <div className="grid grid-cols-3 gap-2">
            <Stat value={formatTime(recipe)} label="Cook time" />
            <Stat value={formatCost(recipe) ?? "—"} label="Est. cost" />
            <Stat value={recipe.difficulty} label="Difficulty" />
          </div>

          <div className="mt-7 grid gap-8 sm:grid-cols-[.8fr_1.2fr]">
            <section>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Ingredients</h3>
                <span className="text-2xs text-foreground/60">
                  {recipe.ingredients.length} {recipe.ingredients.length === 1 ? "item" : "items"}
                </span>
              </div>
              {recipe.ingredients.length === 0 ? (
                <p className="mt-4 text-xs text-foreground/60">No ingredients saved yet.</p>
              ) : (
                <div className="mt-4 divide-y divide-border">
                  {recipe.ingredients.map((i) => (
                    <div key={i.id} className="flex items-center justify-between gap-4 py-3 first:pt-0">
                      <div className="flex items-center gap-2.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                        <span className="text-xs text-foreground/60">{i.name}</span>
                      </div>
                      <span className="shrink-0 text-2xs text-foreground/60">{i.amount}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <h3 className="text-sm font-semibold">Method</h3>
              <div className="mt-4 rounded-xl border border-border bg-foreground/[0.025] p-4">
                <p className="whitespace-pre-line text-sm leading-7 text-foreground/60">
                  {recipe.notes || "No method saved yet."}
                </p>
              </div>
            </section>
          </div>
        </div>
      </ModalBody>

      <ModalFooter
        start={
          <ModalButton variant="danger" onClick={remove}>
            <Trash2 /> Delete
          </ModalButton>
        }
      >
        <ModalButton variant="ghost" onClick={() => onOpenChange(false)}>
          Close
        </ModalButton>
        <ModalButton accent="var(--primary)" onClick={edit}>
          <Pencil /> Edit recipe
        </ModalButton>
      </ModalFooter>
    </>
  );
}
