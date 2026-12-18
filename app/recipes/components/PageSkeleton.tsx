import { Utensils } from "lucide-react";
import { FILTERS } from "@/app/recipes/data/main";
import { FilterBarSkeleton } from "@/app/components/FilterBar/FilterBarSkeleton";

const pulse = "skeleton";

/** Everything under the Recipes header (tonight's pick, weekly plan, toolbar, cards), until the recipes arrive */
export function RecipesBodySkeleton() {
  return (
    <>
      <span className="sr-only" role="status">Loading recipes…</span>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12" aria-hidden>
        {/* Featured card */}
        <article className="flex min-h-[20rem] flex-col justify-between overflow-hidden rounded-xl border border-border bg-card p-6 sm:p-8 lg:col-span-7">
          <span className="w-fit rounded-md bg-muted px-2.5 py-1 text-xs">Tonight&apos;s pick</span>
          <div>
            <div className={`${pulse} h-5 w-36 rounded-md`} />
            <div className={`${pulse} mt-4 h-9 w-full max-w-md rounded-lg`} />
            <div className={`${pulse} mt-5 h-9 w-28 rounded-lg`} />
          </div>
        </article>

        {/* Weekly plan: the loaded card's size (its own height on phones, the row's beside the pick) */}
        <section className="flex h-[192px] flex-col rounded-xl border border-border bg-card p-6 lg:col-span-5 lg:h-auto">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-lg font-semibold">Weekly plan</h2>
              <div className={`${pulse} mt-2 h-3.5 w-32 rounded-md`} />
            </div>
            <Utensils className="size-4 text-muted-foreground" aria-hidden />
          </div>
          <div className="mt-5 space-y-3.5 overflow-hidden">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <div className={`${pulse} h-3.5 w-8 rounded-md`} />
                <div className={`${pulse} h-3.5 flex-1 rounded-md`} style={{ maxWidth: `${[62, 48, 70, 55, 40][i]}%` }} />
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Filter bar: real labels and search, bones for counts */}
      <FilterBarSkeleton labels={[...FILTERS]} counts placeholder="Search recipes or ingredients" select="Newest" />

      {/* Recipe cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="overflow-hidden rounded-xl border border-border bg-card">
            <div className={`${pulse} h-48`} />
            <div className="p-5">
              <div className={`${pulse} h-6 w-4/5 rounded-md`} />
              <div className="mt-4 flex items-center justify-between">
                <div className={`${pulse} h-4 w-20 rounded-md`} />
                <div className={`${pulse} h-4 w-12 rounded-md`} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
