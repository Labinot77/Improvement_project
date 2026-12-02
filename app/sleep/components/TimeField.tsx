"use client";

import type { ReactNode } from "react";

type Props = { label: ReactNode; value: string; onChange: (v: string) => void; id?: string };

// Big, tappable time input used by the quick log and the modal
export function TimeField({ label, value, onChange, id }: Props) {
  return (
    <label htmlFor={id} className="block min-w-0 rounded-xl border border-border bg-foreground/[0.04] px-3 py-3 sm:px-4 transition focus-within:border-border focus-within:ring-2 focus-within:ring-ring/40">
      <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">{label}</span>
      <input
        id={id}
        type="time"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full min-w-0 bg-transparent text-xl font-semibold sm:text-2xl tabular-nums text-foreground outline-none "
      />
    </label>
  );
}
