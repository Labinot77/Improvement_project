import { FilterBarSkeleton } from "@/app/components/FilterBar/FilterBarSkeleton";
import { ALL_CATEGORIES } from "@/app/lessons/constants/Main";

/** The lessons filter bar before the list arrives (same labels and size as the loaded one) */
export function LessonsFilterSkeleton() {
  return <FilterBarSkeleton labels={ALL_CATEGORIES} counts placeholder="Search lessons…" />;
}
