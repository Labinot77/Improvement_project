"use client";

import { BookOpen, CandlestickChart, Dumbbell, ListChecks, Moon, Pencil, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { useModal } from "@/providers/Modalprovider";
import { today } from "@/lib/mics/date";
import { keepScroll } from "@/lib/keepScroll";
import { saveLesson } from "@/app/lessons/actions/main";
import { useJournalModals } from "@/app/journal/components/useJournalModals";
import { useRecipeModals } from "@/app/recipes/components/UseRecipeModal";
import { orThrow } from "@/lib/orThrow";

export type QuickAction = { href: string; label: string; icon: LucideIcon; color: string; run: () => void };

// Every "create" action in the app, keyed by the page it belongs to
export function useQuickAdd(): QuickAction[] {
  const { open } = useModal();
  const journal = useJournalModals();
  const recipes = useRecipeModals();

  return [
    { href: "/progress", label: "Task", icon: ListChecks, color: "var(--primary)", run: () => open("progress_create", {}) },
    { href: "/trading", label: "Trade", icon: CandlestickChart, color: "var(--trade-accent)", run: () => open("trade_form", { defaults: { date: today() } }) },
    { href: "/activity", label: "Workout", icon: Dumbbell, color: "var(--primary)", run: () => open("workout_form", {}) },
    { href: "/sleep", label: "Night", icon: Moon, color: "var(--primary)", run: () => open("sleep_form", {}) },
    {
      href: "/lessons",
      label: "Lesson",
      icon: BookOpen,
      color: "var(--primary)",
      run: () => open("lesson", { selectedDate: today(), onSave: (id, v) => keepScroll(() => orThrow(saveLesson(id, v))).then(() => {}) }),
    },
    { href: "/journal", label: "Journal entry", icon: Pencil, color: "var(--primary)", run: () => journal.openForm({ date: today() }) },
    { href: "/recipes", label: "Recipe", icon: UtensilsCrossed, color: "var(--primary)", run: () => recipes.openForm() },
  ];
}
