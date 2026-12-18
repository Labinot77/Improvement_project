import { FilterBarSkeleton } from "@/app/components/FilterBar/FilterBarSkeleton";
import { FILTERS } from "@/constants/journal";

/** The journal filter bar before the list arrives (same labels and size as the loaded one) */
export function JournalFilterSkeleton() {
  return <FilterBarSkeleton labels={FILTERS.map((f) => f.label)} counts placeholder="Search your entries…" />;
}
