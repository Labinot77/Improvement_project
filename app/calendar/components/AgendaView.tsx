"use client";

import { useEffect, useRef } from "react";
import { motion } from "motion/react";
import { CalendarX2, Check, ChevronRight, Repeat } from "lucide-react";
import { KIND_META, OCCASION_META, PRIORITY_META } from "@/constants/calendar";
import { datesBetween, habitProgress, toDate } from "@/app/calendar/data/main";
import { FADE_UP, STAGGER } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { CalendarItem, CalendarKind } from "@/types/calendar";
import { useCalendar } from "./useCalendarStore";
import { HabitBadge } from "./HabitBadge";

type Props = {
  date: string;
  today: string;
  visible: Set<CalendarKind>;
  matches: (i: CalendarItem) => boolean;
  onOpenDay: (date: string) => void;
};

const status = (i: CalendarItem, today: string) => {
  if (i.kind === "task") return i.done ? "Done" : i.date < today ? "Missed" : i.priority ? PRIORITY_META[i.priority].label : "To do";
  if (i.kind === "occasion") return [OCCASION_META[i.occasion ?? "other"].label, i.meta].filter(Boolean).join(" · ");
  return i.meta ?? "";
};

/** Chronological list for the loaded month, grouped by day (only days with something on them). */
export function AgendaView({ date, today, visible, matches, onOpenDay }: Props) {
  const { byDate, data } = useCalendar();
  const month = date.slice(0, 7);
  const days = datesBetween(data.from, data.to).filter((d) => d.startsWith(month));
  const groups = days.map((d) => ({ d, items: (byDate.get(d) ?? []).filter((i) => i.kind !== "habit" && visible.has(i.kind) && matches(i)) })).filter((g) => g.items.length);
  const todayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    todayRef.current?.scrollIntoView({ block: "start", behavior: "auto" });
  }, [month]);

  if (!groups.length)
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card px-6 py-14 text-center shadow-card">
        <CalendarX2 className="size-6 text-muted-foreground" />
        <p className="text-md font-medium">Nothing this month</p>
        <p className="max-w-72 text-sm text-muted-foreground">Nothing matches your filters. Tap a day in Month view to add something.</p>
      </div>
    );

  return (
    <motion.div variants={STAGGER} initial="hidden" animate="show" className="space-y-4">
      {groups.map(({ d, items }) => {
        const isToday = d === today;
        return (
          <motion.section key={d} variants={FADE_UP} ref={isToday || (d > today && !groups.some((g) => g.d === today) && groups.find((g) => g.d > today)?.d === d) ? todayRef : undefined} className="scroll-mt-32">
            <button type="button" onClick={() => onOpenDay(d)} className="mb-1.5 flex w-full items-baseline gap-2 px-1 text-left">
              <span className={cn("text-sm font-semibold", isToday && "text-brand")}>{isToday ? "Today" : toDate(d).toLocaleDateString("en-GB", { weekday: "long" })}</span>
              <span className="text-sm text-muted-foreground">{toDate(d).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}</span>
              {visible.has("habit") && <HabitBadge {...habitProgress(byDate.get(d))} date={d} today={today} className="ml-auto self-center" />}
            </button>
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card shadow-card">
              {items.map((it) => (
                <li key={it.key}>
                  <button
                    type="button"
                    onClick={() => onOpenDay(d)}
                    className={cn("flex min-h-14 w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-muted/50 active:bg-muted", (it.done || (d < today && it.kind !== "task" && it.kind !== "occasion")) && "opacity-60")}
                  >
                    <span className="h-9 w-1 shrink-0 rounded-full" style={{ background: KIND_META[it.kind].color }} aria-hidden />
                    <span className="w-12 shrink-0 whitespace-pre-line text-xs tabular-nums text-muted-foreground">{it.kind === "occasion" ? <span className="text-base" aria-hidden>{OCCASION_META[it.occasion ?? "other"].icon}</span> : it.start ? (it.end ? `${it.start}\n${it.end}` : it.start) : "All day"}</span>
                    <span className="min-w-0 flex-1">
                      <span className={cn("flex items-center gap-1.5 text-md font-medium", it.done && "line-through decoration-muted-foreground/60")}>
                        {it.done && <Check className="size-3.5 shrink-0" style={{ color: KIND_META[it.kind].color }} strokeWidth={3} />}
                        <span className="truncate">{it.title}</span>
                        {it.repeats && it.kind !== "occasion" && <Repeat className="size-3 shrink-0 text-muted-foreground" />}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {KIND_META[it.kind].label} · {status(it, today)}
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" />
                  </button>
                </li>
              ))}
            </ul>
          </motion.section>
        );
      })}
    </motion.div>
  );
}
