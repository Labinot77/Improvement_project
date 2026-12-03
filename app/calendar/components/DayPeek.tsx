"use client";

import { ChevronRight } from "lucide-react";
import { KIND_META } from "@/constants/calendar";
import { longDate } from "@/app/calendar/data/main";
import { cn } from "@/lib/utils";
import type { CalendarKind } from "@/types/calendar";
import { useCalendar } from "./useCalendarStore";

/** Phones only: what's on the selected day, below the month grid. Tap to open the full day. */
export function DayPeek({ date, today, visible, onOpenDay }: { date: string; today: string; visible: Set<CalendarKind>; onOpenDay: (d: string) => void }) {
  const { byDate } = useCalendar();
  const items = (byDate.get(date) ?? []).filter((i) => visible.has(i.kind) && !i.habit);
  return (
    <section className="mt-4 md:hidden" aria-label={`Entries on ${longDate(date)}`}>
      <button type="button" onClick={() => onOpenDay(date)} className="mb-1.5 flex w-full items-center justify-between px-1 text-left">
        <span className="text-sm font-semibold">{date === today ? "Today" : longDate(date)}</span>
        <span className="flex items-center gap-0.5 text-xs font-medium text-brand">
          Open day <ChevronRight className="size-3.5" />
        </span>
      </button>
      {items.length ? (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card shadow-card">
          {items.slice(0, 6).map((it) => (
            <li key={it.key}>
              <button type="button" onClick={() => onOpenDay(date)} className={cn("flex min-h-12 w-full items-center gap-3 px-3.5 py-2 text-left active:bg-muted", it.done && "opacity-60")}>
                <span className="h-7 w-1 shrink-0 rounded-full" style={{ background: KIND_META[it.kind].color }} />
                <span className="w-11 shrink-0 text-xs tabular-nums text-muted-foreground">{it.start ?? "All day"}</span>
                <span className={cn("min-w-0 flex-1 truncate text-md", it.done && "line-through")}>{it.title}</span>
              </button>
            </li>
          ))}
          {items.length > 6 && (
            <li>
              <button type="button" onClick={() => onOpenDay(date)} className="w-full px-3.5 py-2.5 text-left text-sm text-muted-foreground active:bg-muted">
                + {items.length - 6} more
              </button>
            </li>
          )}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">Nothing on this day.</p>
      )}
    </section>
  );
}
