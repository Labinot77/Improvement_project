"use client";

import type { ReactNode } from "react";

type Props = { label: ReactNode; value: string; onChange: (v: string) => void; id?: string };

// Big, tappable time input used by the quick log and the modal
export function TimeField({ label, value, onChange, id }: Props) {
  return (
    <label htmlFor={id} className="block min-w-0 rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-3 sm:px-4 transition focus-within:border-white/25 focus-within:ring-2 focus-within:ring-white/10">
      <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-500">{label}</span>
      <input
        id={id}
        type="time"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full min-w-0 bg-transparent text-xl font-semibold sm:text-2xl tabular-nums text-zinc-100 outline-none [color-scheme:dark]"
      />
    </label>
  );
}
