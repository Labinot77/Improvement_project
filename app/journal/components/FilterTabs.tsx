"use client";

import { motion } from "motion/react";
import { SPRING } from "@/lib/motion";
import { FILTERS } from "@/constants/journal";
import type { JournalFilter } from "@/types/journal";

// Filter pills. Filtering happens in the browser, so a tap updates the list immediately.
export function FilterTabs({ active, onChange }: { active: JournalFilter; onChange: (f: JournalFilter) => void }) {
  return (
    <div role="tablist" aria-label="Filter entries" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
      {FILTERS.map((f) => (
        <button
          key={f.key}
          type="button"
          role="tab"
          aria-selected={active === f.key}
          onClick={() => onChange(f.key)}
          className={`relative shrink-0 rounded-lg px-3.5 py-2 text-sm transition-colors ${active === f.key ? "text-brand" : "text-muted-foreground hover:text-foreground"}`}
        >
          {active === f.key && <motion.span layoutId="journal-filter-pill" className="absolute inset-0 rounded-lg bg-primary/15 ring-1 ring-primary/30" transition={SPRING} />}
          <span className="relative">{f.label}</span>
        </button>
      ))}
    </div>
  );
}
