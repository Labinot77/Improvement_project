"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { SPRING } from "@/lib/motion";
import { ChevronLeft, ChevronRight, Plus, Search, X } from "lucide-react";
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
import { FilterTabs } from "./FilterTabs";
import { RecipeCard } from "./Card";
import { useRecipeModals } from "./UseRecipeModal";

export interface BrowseState {
  filter: Filter;
  q: string;
  sort: Sort;
  page: number;
}

// Mirror the state in the URL (no server round trip) so refresh and Back keep your place
function writeUrl({ filter, q, sort, page }: BrowseState) {
  const params = new URLSearchParams();
  if (filter !== "All recipes") params.set("filter", filter);
  if (q.trim()) params.set("q", q.trim());
  if (sort !== "Newest") params.set("sort", sort);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
}

// Searchable, sortable, paginated recipe grid. Everything filters instantly on the client.
export function RecipeBrowser({ recipes, initial }: { recipes: Recipe[]; initial: BrowseState }) {
  const { openForm, openPreview, confirmDelete } = useRecipeModals();
  const [state, setState] = useState(initial);
  const { filter, q, sort } = state;
  const searchRef = useRef<HTMLInputElement>(null);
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

  // "/" focuses search, ← → flip pages (when not typing)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const typing = (e.target as Element | null)?.closest?.("input, textarea, select, [contenteditable], [role=dialog]");
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === "ArrowRight") goTo(page + 1);
      else if (e.key === "ArrowLeft") goTo(page - 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <MotionConfig>
      <section aria-label="Your recipes" className="scroll-mt-20" ref={topRef}>
        {/* Toolbar */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <FilterTabs active={filter} counts={counts} onChange={(f) => update({ filter: f })} />

          <div className="flex items-center gap-2">
            <label className="relative flex-1 lg:w-72 lg:flex-none">
              <span className="sr-only">Search recipes</span>
              <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <input
                ref={searchRef}
                type="search"
                value={q}
                onChange={(e) => update({ q: e.target.value })}
                onKeyDown={(e) => e.key === "Escape" && update({ q: "" })}
                placeholder="Search recipes or ingredients"
                className="h-11 w-full rounded-lg border border-border bg-foreground/[0.04] pl-11 pr-10 text-sm text-foreground placeholder:text-muted-foreground/75 transition focus:border-border focus:outline-none focus:ring-2 focus:ring-primary/20 [&::-webkit-search-cancel-button]:hidden"
              />
              {q ? (
                <button
                  type="button"
                  onClick={() => update({ q: "" })}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-muted-foreground transition hover:bg-foreground/10 hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute right-4 top-1/2 hidden -translate-y-1/2 rounded border border-border px-1.5 text-2xs text-muted-foreground/75 lg:block">
                  /
                </kbd>
              )}
            </label>

            <select
              value={sort}
              onChange={(e) => update({ sort: e.target.value as Sort })}
              aria-label="Sort recipes"
              className="h-11 cursor-pointer rounded-lg border border-border bg-foreground/[0.04] px-4 text-sm text-foreground/80 transition hover:border-border focus:outline-none focus:ring-2 focus:ring-primary/20 "
            >
              {SORTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Result line */}
        <p className="mt-6 text-sm text-muted-foreground" aria-live="polite">
          {results.length
            ? `Showing ${from}–${to} of ${results.length} ${results.length === 1 ? "recipe" : "recipes"}${q.trim() ? ` for “${q.trim()}”` : ""}`
            : " "}
        </p>

        {/* Grid */}
        {results.length > 0 ? (
          <motion.ul layout className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6 xl:gap-5">
            <AnimatePresence mode="popLayout" initial={false}>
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
          </motion.ul>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 flex flex-col items-center rounded-xl border border-dashed border-border px-6 py-14 text-center"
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
