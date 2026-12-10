import { Suspense } from "react";
import { Utensils } from "lucide-react";
import { FILTERS, SORTS, cover, dayKey, formatTime, weekday, type Filter, type Sort } from "@/app/recipes/data/main";
import { getRecipes } from "@/app/recipes/store/main";
import { RecipeButton } from "@/app/recipes/components/Button";
import { RecipeBrowser } from "@/app/recipes/components/RecipeBrowser";
import PageHeader from "@/app/components/PageHeader";
import { CARD, PAGE } from "@/constants/ui";
import { RecipesBodySkeleton } from "./components/PageSkeleton";
import { Fresh } from "@/app/components/loading/Fresh";

const PLAN_ROWS = 5;

const focus = "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50";

type Initial = { filter: Filter; sort: Sort; q: string; page: number };

// Recipes: the header shows at once; tonight's pick, the plan and the collection stream in
export default async function RecipesPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; q?: string; sort?: string; page?: string }>;
}) {
  const params = await searchParams;
  const initial = {
    filter: FILTERS.includes(params.filter as Filter) ? (params.filter as Filter) : "All recipes",
    sort: SORTS.includes(params.sort as Sort) ? (params.sort as Sort) : "Newest",
    q: params.q ?? "",
    page: Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1),
  } satisfies Initial;

  return (
    <main className={PAGE}>
      <PageHeader title="Recipes" subtitle="Save favourites, plan meals, and make healthy choices easier." />
      <Suspense fallback={<RecipesBodySkeleton />}>
        <Body initial={initial} />
      </Suspense>
      <Fresh />
    </main>
  );
}

async function Body({ initial }: { initial: Initial }) {
  const recipes = await getRecipes();
  const today = dayKey();

  const dinners = recipes.filter((r) => r.mealType === "Dinner");
  const featured = dinners.find((r) => r.date === today) ?? dinners[0];
  const rest = recipes.filter((r) => r.id !== featured?.id);

  // Weekly plan = recipes planned for the next 7 days
  const plan = recipes
    .filter((r) => r.date >= today && r.date <= dayKey(7))
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <>
      <div className="reveal grid grid-cols-1 gap-5 lg:grid-cols-12">
        {featured && (
          <article className="group relative isolate flex min-h-[20rem] flex-col justify-between overflow-hidden rounded-xl border border-border p-6 text-white sm:p-8 lg:col-span-7">
            <div
              aria-hidden
              className="absolute inset-0 -z-10 transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              style={cover(featured)}
            />
            <span className="w-fit rounded-md bg-black/25 px-2.5 py-1 text-xs backdrop-blur">Tonight&apos;s pick</span>
            <div>
              <p className="text-sm text-white/80">
                {featured.mealType} · {formatTime(featured)}
              </p>
              <h2 className="mt-1.5 max-w-xl text-2xl font-semibold leading-tight tracking-tight">{featured.title}</h2>
              <RecipeButton
                mode="preview"
                recipe={featured}
                className={`mt-5 inline-flex h-9 items-center rounded-lg bg-white px-4 text-sm font-medium text-[#242622] transition hover:bg-white/90 active:scale-[0.98] ${focus}`}
              >
                View recipe
              </RecipeButton>
            </div>
          </article>
        )}

        <section
          aria-labelledby="plan-title"
          className={`${CARD} flex flex-col p-6 ${featured ? "lg:col-span-5" : "lg:col-span-12"}`}
        >
          <div className="flex items-start justify-between">
            <div>
              <h2 id="plan-title" className="text-lg font-semibold">Weekly plan</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {plan.length} {plan.length === 1 ? "meal" : "meals"} in the next 7 days
              </p>
            </div>
            <Utensils className="size-4 text-muted-foreground" aria-hidden />
          </div>

          {plan.length === 0 ? (
            <p className="mt-5 rounded-lg bg-muted/70 p-4 text-sm text-muted-foreground">Nothing planned yet. Give a recipe a date to plan it.</p>
          ) : (
            <ul className="mt-4 -mx-2 space-y-0.5">
              {plan.slice(0, PLAN_ROWS).map((r) => (
                <li key={r.id}>
                  <RecipeButton
                    mode="preview"
                    recipe={r}
                    className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted/70 ${focus}`}
                  >
                    <span className="w-10 shrink-0 text-sm text-muted-foreground">{weekday(r.date)}</span>
                    <span className="min-w-0 flex-1 truncate text-md">{r.title}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{r.mealType}</span>
                  </RecipeButton>
                </li>
              ))}
              {plan.length > PLAN_ROWS && <li className="px-2 pt-1 text-sm text-muted-foreground">+{plan.length - PLAN_ROWS} more</li>}
            </ul>
          )}
        </section>
      </div>

      <div className="reveal">
        <RecipeBrowser recipes={rest} initial={initial} />
      </div>
    </>
  );
}