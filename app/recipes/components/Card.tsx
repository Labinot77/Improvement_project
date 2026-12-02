"use client";

import { forwardRef } from "react";
import { motion } from "framer-motion";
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
  "grid size-9 place-items-center rounded-full bg-black/45 text-white/80 backdrop-blur transition hover:bg-black/70 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/60";

// Recipe tile: tap to open, quick edit/delete on hover (always visible on touch)
export const RecipeCard = forwardRef<HTMLLIElement, Props>(function RecipeCard({ recipe, onOpen, onEdit, onDelete }, ref) {
  const meal = MEAL_META[recipe.mealType];
  const difficulty = DIFFICULTY_META[recipe.difficulty];
  const cost = formatCost(recipe);

  return (
    <motion.li
      ref={ref}
      layout
      initial={{ opacity: 0, y: 16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.15 } }}
      transition={{ type: "spring", stiffness: 380, damping: 32 }}
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.98 }}
      className="group relative overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#11131a] transition-colors duration-300 hover:border-white/20 hover:shadow-[0_18px_50px_-20px_rgba(0,0,0,.8)]"
    >
      {/* Whole card opens the preview */}
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Open ${recipe.title}`}
        className="absolute inset-0 z-[1] rounded-[1.75rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-300/50"
      />

      <div className="relative h-48 overflow-hidden">
        <div
          className="absolute inset-0 transition-transform duration-500 ease-out group-hover:scale-105"
          style={cover(recipe)}
        />
        <span
          className="absolute left-4 top-4 rounded-full bg-black/45 px-3 py-1 text-xs font-medium backdrop-blur"
          style={{ color: meal.color }}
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
            className={`${ICON_BUTTON} hover:bg-red-500/80`}
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>

      <div className="pointer-events-none p-5">
        <h3 className="line-clamp-2 text-lg font-semibold leading-snug transition-colors group-hover:text-emerald-200">
          {recipe.title}
        </h3>

        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-zinc-500">
          <span className="flex items-center gap-1.5">
            {recipe.needsOvernightRest ? <Moon className="size-4" aria-hidden /> : <Clock className="size-4" aria-hidden />}
            {formatTime(recipe)}
          </span>
          <span
            className="rounded-full px-2 py-0.5 text-xs font-medium"
            style={{ color: difficulty.color, background: `${difficulty.color}1a` }}
          >
            {difficulty.label}
          </span>
          {cost && <span className="ml-auto tabular-nums text-zinc-300">{cost}</span>}
        </div>

        {recipe.ingredients.length > 0 && (
          <p className="mt-3 truncate text-xs text-zinc-600">
            {recipe.ingredients.map((i) => i.name).join(" · ")}
          </p>
        )}
      </div>
    </motion.li>
  );
});
