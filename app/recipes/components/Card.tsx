"use client";

import { tint } from "@/lib/color";

import { forwardRef } from "react";
import { motion } from "motion/react";
import { FADE, SPRING } from "@/lib/motion";
import { Clock, Moon, Pencil, Trash2 } from "lucide-react";
import type { Recipe } from "@/types/Recipies/main";
import { DIFFICULTY_META, MEAL_META } from "@/constants/recipes";
import { cover, formatCost, formatTime } from "@/app/recipes/data/main";

interface Props {
  recipe: Recipe;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

const ICON_BUTTON =
  "grid size-9 place-items-center rounded-full bg-black/45 text-white/85 backdrop-blur transition hover:bg-black/70 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60";

// Recipe tile: tap to open, quick edit/delete on hover (always visible on touch)
export const RecipeCard = forwardRef<HTMLLIElement, Props>(function RecipeCard({ recipe, onOpen, onEdit, onDelete }, ref) {
  const meal = MEAL_META[recipe.mealType];
  const difficulty = DIFFICULTY_META[recipe.difficulty];
  const cost = formatCost(recipe);

  return (
    <motion.li
      ref={ref}
      // Filter changes swap cards with a quick fade (no rise), so results feel instant;
      // cards that stay just slide to their new place
      layout="position"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.08 } }}
      transition={{ opacity: FADE, layout: SPRING }}
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.98 }}
      className="group relative overflow-hidden rounded-xl border border-border bg-card transition-colors duration-300 hover:border-foreground/15 hover:shadow-md hover:shadow-black/[0.06] dark:hover:shadow-black/30"
    >
      {/* Whole card opens the preview */}
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Open ${recipe.title}`}
        className="absolute inset-0 z-[1] rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/50"
      />

      <div className="relative h-48 overflow-hidden">
        <div
          className="absolute inset-0 transition-transform duration-500 ease-out group-hover:scale-105"
          style={cover(recipe)}
        />
        <span
          className="absolute left-3 top-3 rounded-md bg-black/40 px-2 py-1 text-xs font-medium text-white/90 backdrop-blur"
        >
          {meal.icon} {recipe.mealType}
        </span>

        {/* Quick actions sit above the open button */}
        <div className="absolute right-3 top-3 z-[2] flex gap-1.5 transition duration-200 [@media(hover:hover)]:translate-y-[-4px] [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:translate-y-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100">
          <button type="button" onClick={onEdit} aria-label={`Edit ${recipe.title}`} className={ICON_BUTTON}>
            <Pencil className="size-4" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete ${recipe.title}`}
            className={`${ICON_BUTTON} hover:bg-destructive/80`}
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>

      <div className="pointer-events-none p-5">
        <h3 className="line-clamp-2 text-lg font-semibold leading-snug transition-colors group-hover:text-brand">
          {recipe.title}
        </h3>

        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            {recipe.needsOvernightRest ? <Moon className="size-4" aria-hidden /> : <Clock className="size-4" aria-hidden />}
            {formatTime(recipe)}
          </span>
          <span
            className="rounded-md px-2 py-0.5 text-xs font-medium"
            style={{ color: difficulty.color, background: tint(difficulty.color, 14) }}
          >
            {difficulty.label}
          </span>
          {cost && <span className="ml-auto tabular-nums text-foreground/80">{cost}</span>}
        </div>

        {recipe.ingredients.length > 0 && (
          <p className="mt-3 truncate text-xs text-muted-foreground/75">
            {recipe.ingredients.map((i) => i.name).join(" · ")}
          </p>
        )}
      </div>
    </motion.li>
  );
});
