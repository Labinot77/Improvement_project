import PageHeader from "@/app/components/PageHeader";
import { PAGE } from "@/constants/ui";
import { RecipesBodySkeleton } from "./components/PageSkeleton";

// Shown for the moment before the page arrives (the page then streams its own parts).
// Static text is real, data-driven parts are placeholders, so nothing jumps.
export default function Loading() {
  return (
    <main className={PAGE} aria-busy="true">
      <PageHeader title="Recipes" subtitle="Save favourites, plan meals, and make healthy choices easier." />
      <RecipesBodySkeleton />
    </main>
  );
}
