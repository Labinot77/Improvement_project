"use client";

import { ALL_CATEGORIES } from "@/app/lessons/constants/Main";

// Category filter. Filtering happens in the browser, so a tap updates the list immediately.
export function CategoryChips({ active, onChange, counts }: { active: string; onChange: (c: string) => void; counts?: Record<string, number> }) {
  return (
    <nav aria-label="Filter lessons" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:gap-2.5 sm:px-0">
      {ALL_CATEGORIES.map((cat) => (
        <button
          key={cat}
          type="button"
          onClick={() => onChange(cat)}
          aria-pressed={active === cat}
          className={`flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3.5 text-sm transition-colors ${
            active === cat ? "border-foreground bg-foreground font-medium text-background" : "border-border text-muted-foreground hover:text-foreground"
          }`}
        >
          {cat}
          {counts && <span className={`text-xs tabular-nums ${active === cat ? "text-background/70" : "text-muted-foreground/70"}`}>{counts[cat] ?? 0}</span>}
        </button>
      ))}
    </nav>
  );
}
