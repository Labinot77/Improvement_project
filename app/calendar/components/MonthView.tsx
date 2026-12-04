"use client";

import { useState } from "react";
import { KIND_META, KINDS } from "@/constants/calendar";
import { habitProgress, monthGrid, toDate } from "@/app/calendar/data/main";
import { cn } from "@/lib/utils";
import type { CalendarItem, CalendarKind } from "@/types/calendar";
import { useCalendar } from "./useCalendarStore";
import { DRAG_TYPE, ItemChip } from "./ItemChip";
import { DayMenu } from "./DayMenu";
import { HabitBadge, HabitDot } from "./HabitBadge";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type Props = {
  date: string;
  today: string;
  visible: Set<CalendarKind>;
  compact: boolean;
  matches: (i: CalendarItem) => boolean;
  onOpenDay: (date: string) => void;
  onGoToDay: (date: string) => void;
};

/**
 * Month grid. Desktop: titles in each day (a few, then "+ n more"), drag entries
 * between days, right-click for actions. Phones: compact cells with coloured dots.
 */
export function MonthView({ date, today, visible, compact, matches, onOpenDay, onGoToDay }: Props) {
  const { byDate, data, moveItem } = useCalendar();
  const days = monthGrid(date);
  const month = toDate(date).getMonth();
  const [over, setOver] = useState<string | null>(null);
  const perDay = compact ? 2 : 4;

  // Weekly non-negotiables repeat every week: a progress badge per day instead of a chip each
  const itemsFor = (d: string) => (byDate.get(d) ?? []).filter((i) => i.kind !== "habit" && visible.has(i.kind) && matches(i));
  const showHabits = visible.has("habit");

  function drop(e: React.DragEvent, d: string) {
    e.preventDefault();
    setOver(null);
    const key = e.dataTransfer.getData(DRAG_TYPE);
    for (const list of byDate.values()) {
      const item = list.find((i) => i.key === key);
      if (item) return moveItem(item, d);
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
      <div className="grid grid-cols-7 border-b border-border">
        {WEEKDAYS.map((w) => (
          <div key={w} className="px-2 py-2 text-center text-xs font-medium text-muted-foreground md:text-left md:px-3">
            <span className="md:hidden">{w[0]}</span>
            <span className="max-md:hidden">{w}</span>
          </div>
        ))}
      </div>

      <div className={cn("grid grid-cols-7", days.length > 35 ? "grid-rows-6" : "grid-rows-5")}>
        {days.map((d, i) => {
          const items = itemsFor(d);
          const inMonth = toDate(d).getMonth() === month;
          const isToday = d === today;
          const past = d < today;
          const loaded = d >= data.from && d <= data.to;
          const kinds = KINDS.filter((k) => items.some((it) => it.kind === k));
          const habits = showHabits && loaded ? habitProgress(byDate.get(d)) : { done: 0, total: 0 };
          const label = `${toDate(d).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}: ${items.length ? `${items.length} item${items.length > 1 ? "s" : ""}` : "nothing"}${habits.total ? `, non-negotiables ${habits.done} of ${habits.total} done` : ""}`;

          return (
            <DayMenu key={d} date={d} onOpenDay={() => onOpenDay(d)} onGoToDay={() => onGoToDay(d)}>
              <div
                role="button"
                tabIndex={0}
                aria-label={label}
                onClick={() => onOpenDay(d)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpenDay(d))}
                onDragOver={(e) => {
                  if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
                  e.preventDefault();
                  setOver(d);
                }}
                onDragLeave={() => setOver((o) => (o === d ? null : o))}
                onDrop={(e) => drop(e, d)}
                className={cn(
                  "group relative flex cursor-pointer flex-col gap-0.5 border-border p-1 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:bg-muted/60 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/40 md:p-1.5",
                  compact ? "min-h-14 md:min-h-24" : "min-h-16 md:min-h-32",
                  i % 7 !== 6 && "border-r",
                  i < days.length - 7 && "border-b",
                  !inMonth && "bg-muted/30",
                  over === d && "bg-primary/10 ring-2 ring-inset ring-primary/50",
                )}
              >
                <span
                  className={cn(
                    "grid size-7 shrink-0 place-items-center self-center rounded-full text-sm tabular-nums md:self-start md:size-6 md:text-xs",
                    isToday ? "bg-gradient-brand font-semibold text-primary-foreground" : inMonth ? "text-foreground" : "text-muted-foreground/70",
                  )}
                >
                  {toDate(d).getDate()}
                </span>
                <HabitBadge {...habits} date={d} today={today} className="absolute right-1.5 top-2 max-md:hidden" />

                {/* Phones: dots per category */}
                <span className="flex flex-wrap justify-center gap-[3px] md:hidden" aria-hidden>
                  {kinds.slice(0, 4).map((k) => (
                    <span key={k} className="size-1.5 rounded-full" style={{ background: KIND_META[k].color }} />
                  ))}
                  <HabitDot {...habits} date={d} today={today} />
                </span>

                {/* Desktop: entries */}
                {loaded && (
                  <div className="flex min-w-0 flex-col gap-px max-md:hidden">
                    {items.slice(0, perDay).map((it) => (
                      <ItemChip key={it.key} item={it} past={past && it.kind !== "task" && it.kind !== "occasion"} />
                    ))}
                    {items.length > perDay && (
                      <span className="px-1.5 text-2xs font-medium text-muted-foreground group-hover:text-foreground">+ {items.length - perDay} more</span>
                    )}
                  </div>
                )}
              </div>
            </DayMenu>
          );
        })}
      </div>
    </div>
  );
}
