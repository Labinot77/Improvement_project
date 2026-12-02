"use client";

import { motion } from "framer-motion";
import { FILTERS, type Filter } from "@/app/recipes/data/main";

interface Props {
  active: Filter;
  counts: Record<Filter, number>;
  onChange: (f: Filter) => void;
}

// Meal filters with a sliding pill and a count per filter
export function FilterTabs({ active, counts, onChange }: Props) {
  return (
    <nav aria-label="Filter recipes" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
      {FILTERS.map((f) => (
        <button
          key={f}
          type="button"
          onClick={() => onChange(f)}
          aria-pressed={active === f}
          className={`relative flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50  ${
            active === f ? "font-medium text-brand" : "text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground"
          }`}
        >
          {active === f && (
            <motion.span
              layoutId="recipe-filter-pill"
              className="absolute inset-0 rounded-lg bg-primary/15 ring-1 ring-primary/30"
              transition={{ type: "spring", bounce: 0.2, duration: 0.4 }}
            />
          )}
          <span className="relative">{f}</span>
          <span className={`relative text-xs tabular-nums ${active === f ? "text-brand/70" : "text-muted-foreground/75"}`}>
            {counts[f]}
          </span>
        </button>
      ))}
    </nav>
  );
}
