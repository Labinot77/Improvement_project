"use client";

import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";

/** Search box for lists filtered in the browser: results update as you type, no spinner, no request */
export function LocalSearch({ value, onChange, placeholder = "Search…" }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative w-full sm:max-w-sm">
      <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && onChange("")}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-11 rounded-lg border-border bg-foreground/[0.03] pl-11 pr-10 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button type="button" aria-label="Clear search" onClick={() => onChange("")} className="absolute right-3 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-foreground/10 hover:text-foreground">
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

/** Case-insensitive "does any of these fields contain every word of the search?" */
export function matchesSearch(q: string, ...fields: (string | null | undefined)[]) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const text = fields.join(" \n ").toLowerCase();
  return words.every((w) => text.includes(w));
}
