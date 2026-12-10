"use client";

import { Check } from "lucide-react";
import { KIND_META, OCCASION_META } from "@/constants/calendar";
import { cn } from "@/lib/utils";
import type { CalendarItem } from "@/types/calendar";

export const DRAG_TYPE = "application/x-calendar-item";

/** Drag payload: the item key (looked up again on drop, so nothing stale is moved) */
export function startDrag(e: React.DragEvent, item: CalendarItem) {
  e.dataTransfer.setData(DRAG_TYPE, item.key);
  e.dataTransfer.effectAllowed = "move";
}

/** One entry inside a day: a coloured dot, optional time, title. Done / past entries are quieter. */
export function ItemChip({ item, past, className, showMeta }: { item: CalendarItem; past?: boolean; className?: string; showMeta?: boolean }) {
  const color = KIND_META[item.kind].color;
  // Birthdays & occasions: a rose banner with its icon, so they never read as tasks
  if (item.kind === "occasion")
    return (
      <div
        title={`${OCCASION_META[item.occasion ?? "other"].label}: ${item.title}${item.meta ? ` · ${item.meta}` : ""}`}
        className={cn("reveal flex min-w-0 items-center gap-1 rounded-md px-1.5 py-[3px] text-xs font-medium leading-tight", past && "opacity-60", className)}
        style={{ background: `color-mix(in oklab, ${color} 16%, transparent)`, boxShadow: `inset 2px 0 0 ${color}` }}
      >
        <span className="shrink-0 text-[11px] leading-none" aria-hidden>
          {OCCASION_META[item.occasion ?? "other"].icon}
        </span>
        <span className="min-w-0 truncate">{item.title}</span>
        {showMeta && item.meta && <span className="shrink-0 text-2xs font-normal text-muted-foreground">{item.meta}</span>}
      </div>
    );
  const draggable = !!item.movable;
  return (
    <div
      draggable={draggable}
      onDragStart={draggable ? (e) => startDrag(e, item) : undefined}
      data-movable={draggable || undefined}
      title={`${KIND_META[item.kind].label}: ${item.title}${item.start ? ` · ${item.start}` : ""}`}
      className={cn(
        "reveal group/chip flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-[3px] text-xs leading-tight transition-colors",
        // Timed and multi-day tasks get a soft tint so they read as scheduled blocks
        item.kind === "task" && (item.start || item.span) && !item.done ? "bg-[color-mix(in_oklab,var(--cal-task)_14%,transparent)]" : "hover:bg-muted",
        item.span === "middle" || item.span === "end" ? "rounded-l-none" : "",
        item.span === "middle" || item.span === "start" ? "rounded-r-none" : "",
        draggable && "cursor-grab active:cursor-grabbing",
        (item.done || past) && "opacity-60",
        className,
      )}
    >
      {item.done ? (
        <Check className="size-3 shrink-0" style={{ color }} strokeWidth={3} aria-label="Done" />
      ) : (
        <span className={cn("size-1.5 shrink-0 rounded-full", item.habit && "ring-1 ring-offset-0")} style={{ background: item.habit ? "transparent" : color, ...(item.habit ? { boxShadow: `inset 0 0 0 1.5px ${color}` } : {}) }} aria-hidden />
      )}
      {item.start && (!item.span || item.span === "start") && <span className="shrink-0 tabular-nums text-muted-foreground">{item.start}</span>}
      <span className={cn("min-w-0 truncate", item.done && "line-through decoration-muted-foreground/60")}>{item.title}</span>
      {item.priority === 1 && !item.done && <span className="shrink-0 text-2xs font-semibold text-destructive" aria-label="High priority">!</span>}
      {item.span && item.span !== "start" && <span className="shrink-0 text-2xs text-muted-foreground">(cont.)</span>}
    </div>
  );
}
