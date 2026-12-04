"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A day's non-negotiables at a glance: "2/3" today, a check when all are done,
 * red-tinted when a past day was left unfinished, just the count for days ahead.
 */
export function HabitBadge({ done, total, date, today, className, future: showFuture }: { done: number; total: number; date: string; today: string; className?: string; future?: boolean }) {
  // Days ahead only when asked (a badge on every future day is noise)
  if (!total || (date > today && !showFuture)) return null;
  const complete = done === total;
  const future = date > today;
  const missed = date < today && !complete;
  return (
    <span
      title={`Non-negotiables: ${done} of ${total} done`}
      aria-label={`Non-negotiables: ${done} of ${total} done`}
      className={cn(
        "inline-flex h-4 shrink-0 items-center gap-0.5 rounded-full px-1.5 text-[10px] font-semibold leading-none tabular-nums",
        complete && "bg-[color-mix(in_oklab,var(--cal-habit)_20%,transparent)] text-[var(--cal-habit)]",
        missed && "bg-destructive/10 text-destructive",
        !complete && !missed && !future && "bg-[color-mix(in_oklab,var(--cal-habit)_12%,transparent)] text-foreground",
        future && !complete && "text-muted-foreground ring-1 ring-inset ring-border",
        className,
      )}
    >
      {complete ? <Check className="size-2.5" strokeWidth={3.5} /> : null}
      {future && !done ? total : `${done}/${total}`}
    </span>
  );
}

/** Phones: one small dot in the month cell (filled when every non-negotiable is done) */
export function HabitDot({ done, total, date, today }: { done: number; total: number; date: string; today: string }) {
  if (!total || date > today) return null;
  const complete = done === total;
  const missed = date < today && !complete;
  return (
    <span
      className="size-1.5 rounded-full"
      style={complete ? { background: "var(--cal-habit)" } : { boxShadow: `inset 0 0 0 1.25px ${missed ? "var(--destructive)" : "var(--cal-habit)"}` }}
    />
  );
}
