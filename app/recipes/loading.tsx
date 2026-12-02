import { Utensils } from "lucide-react";
import { FILTERS } from "@/app/recipes/data/main";
import PageHeader from "@/app/components/PageHeader";
import { PAGE } from "@/constants/ui";

const pulse = "animate-pulse bg-foreground/[0.06]";

// Mirrors the recipes page. Static text is real, data-driven parts are placeholders,
// so nothing jumps when the real page replaces this.
export default function Loading() {
  return (
    <main className={PAGE} aria-busy="true">
      <span className="sr-only" role="status">Loading recipes…</span>

      <PageHeader title="Recipes" subtitle="Save favourites, plan meals, and make healthy choices easier." />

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

        {/* Weekly plan */}
        <section className="rounded-xl border border-border bg-card p-6 lg:col-span-5">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-xl font-semibold">Weekly plan</h2>
              <div className={`${pulse} mt-2.5 h-4 w-32 rounded-md`} />
            </div>
            <Utensils className="size-6 text-brand" aria-hidden />
          </div>

          <div className="mt-8 flex flex-col gap-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-4 rounded-xl bg-foreground/[0.045] p-4">
                <div className={`${pulse} size-12 shrink-0 rounded-xl`} />
                <div className={`${pulse} h-5 w-2/3 rounded-md`} />
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Toolbar: filter pills (widths follow the real labels) and search */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between" aria-hidden>
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <div key={f} className={`${pulse} h-9 rounded-lg`} style={{ width: `${f.length * 8 + 56}px` }} />
          ))}
        </div>
        <div className={`${pulse} h-11 w-full rounded-lg lg:w-96`} />
      </div>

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
    </main>
  );
}