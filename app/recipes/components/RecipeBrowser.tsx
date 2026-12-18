"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { SPRING } from "@/lib/motion";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import type { Recipe } from "@/types/Recipies/main";
import {
  FILTERS,
  PAGE_SIZE,
  SORTS,
  matchesFilter,
  matchesQuery,
  pageList,
  sortRecipes,
  type Filter,
  type Sort,
} from "@/app/recipes/data/main";
import { replaceQuery } from "@/lib/urlState";
import { FilterBar } from "@/app/components/FilterBar/FilterBar";
import { SELECT } from "@/app/components/FilterBar/styles";
import { RecipeCard } from "./Card";
import { useRecipeModals } from "./UseRecipeModal";

export interface BrowseState {
  filter: Filter;
  q: string;
  sort: Sort;
  page: number;
}

// Mirror the state in the URL (no server round trip) so refresh and Back keep your place
const writeUrl = ({ filter, q, sort, page }: BrowseState) =>
  replaceQuery({ filter: filter !== "All recipes" ? filter : null, q: q.trim(), sort: sort !== "Newest" ? sort : null, page: page > 1 ? page : null });

// Searchable, sortable, paginated recipe grid. Everything filters instantly on the client.
export function RecipeBrowser({ recipes, initial }: { recipes: Recipe[]; initial: BrowseState }) {
  const { openForm, openPreview, confirmDelete } = useRecipeModals();
  const [state, setState] = useState(initial);
  const { filter, q, sort } = state;
  const topRef = useRef<HTMLDivElement>(null);

  const counts = useMemo(() => {
    const searched = recipes.filter((r) => matchesQuery(r, q));
    return Object.fromEntries(FILTERS.map((f) => [f, searched.filter((r) => matchesFilter(r, f)).length])) as Record<Filter, number>;
  }, [recipes, q]);

  const results = useMemo(
    () => sortRecipes(recipes.filter((r) => matchesFilter(r, filter) && matchesQuery(r, q)), sort),
    [recipes, filter, q, sort],
  );

  const pages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const page = Math.min(state.page, pages); // e.g. after deleting the last recipe on a page
  const items = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const from = results.length ? (page - 1) * PAGE_SIZE + 1 : 0;
  const to = Math.min(page * PAGE_SIZE, results.length);

  useEffect(() => writeUrl({ ...state, page }), [state, page]);

  // Changing filter / search / sort starts again at page 1
  const update = (patch: Partial<BrowseState>) => setState((s) => ({ ...s, page: 1, ...patch }));

  function goTo(p: number) {
    if (p < 1 || p > pages || p === page) return;
    setState((s) => ({ ...s, page: p }));
    // Bring the top of the grid into view if it's scrolled past
    const top = topRef.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) topRef.current?.scrollIntoView({ behavior: document.documentElement.dataset.motion === "reduce" ? "auto" : "smooth", block: "start" });
  }

  // ← → flip pages (when not typing); "/" for search lives in the filter bar
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const typing = (e.target as Element | null)?.closest?.("input, textarea, select, [contenteditable], [role=dialog]");
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight") goTo(page + 1);
      else if (e.key === "ArrowLeft") goTo(page - 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <MotionConfig>
      <section aria-label="Your recipes" className="scroll-mt-20" ref={topRef}>
        <FilterBar
          label="Filter recipes"
          options={FILTERS.map((f) => ({ key: f, label: f, count: counts[f] }))}
          active={filter}
          onChange={(f) => update({ filter: f })}
          search={{ value: q, onChange: (v) => update({ q: v }), placeholder: "Search recipes or ingredients" }}
          extra={
            <select value={sort} onChange={(e) => update({ sort: e.target.value as Sort })} aria-label="Sort recipes" className={SELECT}>
              {SORTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          }
          summary={results.length ? `Showing ${from}–${to} of ${results.length} ${results.length === 1 ? "recipe" : "recipes"}` : "No recipes"}
          tags={[
            ...(filter !== "All recipes" ? [{ key: "filter", label: filter, onRemove: () => update({ filter: "All recipes" }) }] : []),
            ...(q.trim() ? [{ key: "q", label: `“${q.trim()}”`, onRemove: () => update({ q: "" }) }] : []),
          ]}
          onClear={() => update({ filter: "All recipes", q: "" })}
        />

        {/* Grid */}
        {results.length > 0 ? (
          <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6 xl:gap-5">
            <AnimatePresence initial={false}>
              {items.map((r) => (
                <RecipeCard
                  key={r.id}
                  recipe={r}
                  onOpen={() => openPreview(r)}
                  onEdit={() => openForm(r)}
                  onDelete={() => confirmDelete(r)}
                />
              ))}
            </AnimatePresence>
          </ul>
        ) : (
          <motion.div
            className="reveal mt-6 flex flex-col items-center rounded-xl border border-dashed border-border px-6 py-14 text-center"
          >
            <p className="text-lg text-foreground/80">
              {q.trim() ? `Nothing matches “${q.trim()}”` : recipes.length ? "No recipes in this category yet" : "No recipes yet"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {q.trim() || filter !== "All recipes" ? "Try another search or filter." : "Add your first recipe to start your collection."}
            </p>
            <div className="mt-6 flex gap-2">
              {(q.trim() || filter !== "All recipes") && (
                <button
                  type="button"
                  onClick={() => update({ q: "", filter: "All recipes" })}
                  className="h-10 rounded-lg border border-border px-5 text-sm text-foreground/80 transition hover:bg-foreground/[0.05]"
                >
                  Clear filters
                </button>
              )}
              <button
                type="button"
                onClick={() => openForm()}
                className="flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-background transition hover:bg-primary"
              >
                <Plus className="size-4" /> Add recipe
              </button>
            </div>
          </motion.div>
        )}

        {/* Pagination */}
        {pages > 1 && (
          <nav aria-label="Pages" className="mt-10 flex items-center justify-center gap-1.5">
            <PageArrow dir="prev" disabled={page === 1} onClick={() => goTo(page - 1)} />
            {pageList(page, pages).map((p, i) =>
              p === "…" ? (
                <span key={`gap-${i}`} className="w-8 text-center text-muted-foreground/75">
                  …
                </span>
              ) : (
                <button
                  key={p}
                  type="button"
                  onClick={() => goTo(p)}
                  aria-current={p === page ? "page" : undefined}
                  aria-label={`Page ${p}`}
                  className={`relative size-10 rounded-full text-sm tabular-nums transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
                    p === page ? "font-medium text-background" : "text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground"
                  }`}
                >
                  {p === page && (
                    <motion.span
                      layoutId="recipe-page-pill"
                      className="absolute inset-0 rounded-full bg-primary"
                      transition={SPRING}
                    />
                  )}
                  <span className="relative">{p}</span>
                </button>
              ),
            )}
            <PageArrow dir="next" disabled={page === pages} onClick={() => goTo(page + 1)} />
          </nav>
        )}
      </section>
    </MotionConfig>
  );
}

function PageArrow({ dir, disabled, onClick }: { dir: "prev" | "next"; disabled: boolean; onClick: () => void }) {
  const Icon = dir === "prev" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={dir === "prev" ? "Previous page" : "Next page"}
      className="grid size-10 place-items-center rounded-full border border-border text-foreground/80 transition hover:bg-foreground/[0.05] hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:pointer-events-none disabled:opacity-30"
    >
      <Icon className="size-4" />
    </button>
  );
}
