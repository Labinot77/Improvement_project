"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, Sparkles } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import { KIND_META, KINDS } from "@/constants/calendar";
import { datesBetween, iso, shift, toDate } from "@/app/calendar/data/main";
import { EXPAND } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { CalendarItem, CalendarKind } from "@/types/calendar";
import { useCalendar } from "./useCalendarStore";
import { OccasionsTile } from "./Occasions";

const CARD = "rounded-xl border border-border bg-card shadow-card";

/** Category legend that doubles as the filter (show / hide each category; several at once). */
export function Legend({ visible, onToggle, onOnly, collapsible = true }: { visible: Set<CalendarKind>; onToggle: (k: CalendarKind) => void; onOnly: (k: CalendarKind | null) => void; collapsible?: boolean }) {
  const [open, setOpen] = useState(true);
  const all = visible.size === KINDS.length;
  return (
    <div>
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => collapsible && setOpen((o) => !o)} className="flex items-center gap-1.5 text-sm font-semibold" aria-expanded={open}>
          Categories
          {collapsible && <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", !open && "-rotate-90")} />}
        </button>
        {!all && (
          <button type="button" onClick={() => onOnly(null)} className="text-xs font-medium text-brand hover:underline">
            Show all
          </button>
        )}
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul {...EXPAND} className="mt-2 space-y-0.5 overflow-hidden">
            {KINDS.map((k) => (
              <li key={k} className="group/legend flex items-center gap-2.5 rounded-lg px-1 py-1 hover:bg-muted/50">
                <Checkbox
                  id={`cat-${k}`}
                  checked={visible.has(k)}
                  onCheckedChange={() => onToggle(k)}
                  className="data-[state=checked]:border-transparent"
                  style={visible.has(k) ? { background: KIND_META[k].color, borderColor: KIND_META[k].color } : undefined}
                />
                <label htmlFor={`cat-${k}`} className="flex-1 text-sm">
                  {KIND_META[k].label}
                </label>
                <button type="button" onClick={() => onOnly(k)} className="text-2xs text-muted-foreground opacity-0 transition-opacity hover:text-foreground group-hover/legend:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100">
                  Only
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

function MiniItem({ item, onOpen, showDate }: { item: CalendarItem; onOpen: () => void; showDate?: boolean }) {
  return (
    <li>
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-left transition-colors hover:bg-muted/60">
        <span className="h-7 w-[3px] shrink-0 rounded-full" style={{ background: KIND_META[item.kind].color }} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm">{item.title}</span>
          <span className="block truncate text-2xs text-muted-foreground">
            {showDate && `${toDate(item.date).toLocaleDateString("en-GB", { weekday: "short", day: "numeric" })} · `}
            {item.start ?? KIND_META[item.kind].label}
            {item.priority === 1 && " · High priority"}
          </span>
        </span>
      </button>
    </li>
  );
}

type Props = {
  date: string;
  today: string;
  visible: Set<CalendarKind>;
  onToggle: (k: CalendarKind) => void;
  onOnly: (k: CalendarKind | null) => void;
  onPick: (date: string) => void;
  onOpenDay: (date: string) => void;
  onManageOccasions: () => void;
  /** The calendar's items haven't arrived yet: placeholder rows instead of "nothing planned" */
  pending?: boolean;
};

/** Rows shaped like MiniItem, while the calendar loads */
function MiniPlaceholders({ count }: { count: number }) {
  return (
    <ul className="mt-2 space-y-0.5" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="flex items-center gap-2.5 px-1.5 py-1.5">
          <Skeleton className="h-7 w-[3px] shrink-0 rounded-full" />
          <span className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5" style={{ width: `${[70, 55, 64, 48, 60, 52][i % 6]}%` }} />
            <Skeleton className="h-2.5 w-16" />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Desktop side panel: jump to a date, today's focus, what's coming up, and the category legend. */
export function SidePanel({ date, today, visible, onToggle, onOnly, onPick, onOpenDay, onManageOccasions, pending }: Props) {
  const { byDate, data } = useCalendar();
  const todayItems = (byDate.get(today) ?? []).filter((i) => visible.has(i.kind) && i.kind !== "habit" && i.kind !== "occasion");
  // Focus: today's open tasks, high priority and timed ones first
  const focus = todayItems
    .filter((i) => i.kind === "task" && !i.done)
    .sort((a, b) => (a.priority ?? 9) - (b.priority ?? 9) || (a.start ?? "99").localeCompare(b.start ?? "99"))
    .slice(0, 6);
  // Upcoming: open tasks in the next 7 days (from what's loaded; a multi-day task once)
  const upcoming = datesBetween(shift(today, 1), shift(today, 7))
    .flatMap((d) => (byDate.get(d) ?? []).filter((i) => visible.has(i.kind) && i.kind === "task" && !i.done && !i.habit && (!i.span || i.span === "start")))
    .slice(0, 6);

  return (
    <aside className="space-y-4" aria-label="Calendar tools">
      <div className={cn(CARD, "p-1.5")}>
        <Calendar
          mode="single"
          selected={toDate(date)}
          month={toDate(date)}
          onMonthChange={(m) => onPick(iso(new Date(m.getFullYear(), m.getMonth(), Math.min(toDate(date).getDate(), 28), 12)))}
          onSelect={(d) => d && onPick(iso(d))}
          weekStartsOn={1}
          modifiers={{ today: toDate(today) }}
          className="w-full bg-transparent [--cell-size:--spacing(8)]"
        />
      </div>

      <section className={cn(CARD, "p-4")} aria-labelledby="focus-title">
        <h2 id="focus-title" className="flex items-center gap-1.5 text-sm font-semibold">
          <Sparkles className="size-3.5 text-brand" /> Today&apos;s focus
        </h2>
        {pending ? (
          <MiniPlaceholders count={2} />
        ) : focus.length ? (
          <ul className="mt-2 space-y-0.5">
            {focus.map((i) => (
              <MiniItem key={i.key} item={i} onOpen={() => onOpenDay(today)} />
            ))}
          </ul>
        ) : (
          <p className="mt-1.5 text-sm text-muted-foreground">{todayItems.length ? "Everything for today is done." : "Nothing planned for today."}</p>
        )}
      </section>

      <section className={cn(CARD, "p-4")} aria-labelledby="upcoming-title">
        <h2 id="upcoming-title" className="text-sm font-semibold">
          Coming up
        </h2>
        {pending ? (
          <MiniPlaceholders count={6} />
        ) : upcoming.length ? (
          <ul className="mt-2 space-y-0.5">
            {upcoming.map((i) => (
              <MiniItem key={i.key} item={i} showDate onOpen={() => onOpenDay(i.date)} />
            ))}
          </ul>
        ) : (
          <p className="mt-1.5 text-sm text-muted-foreground">No tasks in the next 7 days.</p>
        )}
      </section>

      <OccasionsTile occasions={data.occasions} today={today} onManage={onManageOccasions} />

      <div className={cn(CARD, "p-4")}>
        <Legend visible={visible} onToggle={onToggle} onOnly={onOnly} />
      </div>
    </aside>
  );
}
