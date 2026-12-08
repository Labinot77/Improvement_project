"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { HOUR_PX, KIND_META, SNAP_MINS } from "@/constants/calendar";
import { fromMinutes, habitProgress, toDate, toMinutes } from "@/app/calendar/data/main";
import { useCreate } from "./useCreate";
import { SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { CalendarItem, CalendarKind } from "@/types/calendar";
import { useCalendar } from "./useCalendarStore";
import { DRAG_TYPE, ItemChip } from "./ItemChip";
import { DayMenu } from "./DayMenu";
import { HabitBadge } from "./HabitBadge";

type Props = {
  days: string[];
  today: string;
  /** Current time from the calendar's clock (null before it mounts) */
  now: Date | null;
  visible: Set<CalendarKind>;
  matches: (i: CalendarItem) => boolean;
  onOpenDay: (date: string) => void;
  onGoToDay: (date: string) => void;
};

/** How long a timed item is drawn. Tasks have only a time, so they get a short block (no invented end). */
const durationOf = (i: CalendarItem) => (i.start && i.end ? Math.max(SNAP_MINS, toMinutes(i.end) - toMinutes(i.start)) : 30);
const snap = (m: number) => Math.round(m / SNAP_MINS) * SNAP_MINS;

// Side-by-side columns for items that overlap in time
function layout(items: CalendarItem[]) {
  const sorted = [...items].sort((a, b) => toMinutes(a.start!) - toMinutes(b.start!));
  const out = new Map<string, { col: number; cols: number }>();
  let group: CalendarItem[] = [];
  let groupEnd = -1;
  const flush = () => {
    const ends: number[] = [];
    const cols = new Map<string, number>();
    for (const it of group) {
      const s = toMinutes(it.start!);
      let c = ends.findIndex((e) => e <= s);
      if (c < 0) c = ends.length;
      ends[c] = s + durationOf(it);
      cols.set(it.key, c);
    }
    for (const it of group) out.set(it.key, { col: cols.get(it.key)!, cols: ends.length });
    group = [];
  };
  for (const it of sorted) {
    const s = toMinutes(it.start!);
    if (group.length && s >= groupEnd) flush();
    group.push(it);
    groupEnd = Math.max(groupEnd, s + durationOf(it));
  }
  if (group.length) flush();
  return out;
}

type Drag = { key: string; mode: "move" | "resize"; y0: number; start0: number; dur0: number; date: string; start: number; dur: number; moved: boolean };

/** Week (7 days) and Day (1 day) views: an all-day row, then a 24-hour timeline. */
export function TimelineView({ days, today, now, visible, matches, onOpenDay, onGoToDay }: Props) {
  const { byDate, moveItem } = useCalendar();
  const create = useCreate();
  const scroller = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [over, setOver] = useState<string | null>(null);

  // Start the timeline around 7:00
  useEffect(() => {
    scroller.current?.scrollTo({ top: HOUR_PX * 7 - 8 });
  }, []);

  // Non-negotiables: a progress badge in each day header (Day view also lists them in the all-day row)
  const all = (d: string) => (byDate.get(d) ?? []).filter((i) => (days.length === 1 || i.kind !== "habit" || !!i.start) && visible.has(i.kind) && matches(i));
  const find = (key: string) => {
    for (const list of byDate.values()) {
      const it = list.find((i) => i.key === key);
      if (it) return it;
    }
  };

  /* ---- pointer drag for timed blocks (move in time / across days, resize end) ---- */
  function onPointerDown(e: React.PointerEvent, item: CalendarItem, mode: Drag["mode"]) {
    if (!item.movable || e.button !== 0) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const start0 = toMinutes(item.start!);
    setDrag({ key: item.key, mode, y0: e.clientY, start0, dur0: durationOf(item), date: item.date, start: start0, dur: durationOf(item), moved: false });
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!drag) return;
    const dm = snap(((e.clientY - drag.y0) / HOUR_PX) * 60);
    const moved = drag.moved || Math.abs(e.clientY - drag.y0) > 4;
    if (drag.mode === "resize") {
      setDrag({ ...drag, dur: Math.max(SNAP_MINS, Math.min(24 * 60 - drag.start0, drag.dur0 + dm)), moved });
      return;
    }
    const col = document.elementsFromPoint(e.clientX, e.clientY).find((el) => el instanceof HTMLElement && el.dataset.colDate) as HTMLElement | undefined;
    const start = Math.max(0, Math.min(24 * 60 - drag.dur0, drag.start0 + dm));
    setDrag({ ...drag, start, date: col?.dataset.colDate ?? drag.date, moved: moved || col?.dataset.colDate !== drag.date });
  }
  function onPointerUp(item: CalendarItem) {
    const d = drag;
    setDrag(null);
    if (!d) return;
    if (!d.moved) return onOpenDay(item.date); // a tap opens the day
    // A task given a start and an end in the timeline is a timed task
    const start = fromMinutes(d.start);
    const end = fromMinutes(Math.min(d.start + d.dur, 24 * 60 - 1));
    if (end <= start) return;
    if (start === item.start && end === item.end && d.date === item.date) return;
    moveItem(item, d.date, { start, end });
  }

  /* ---- HTML5 drop for all-day entries (date only) ---- */
  function dropAllDay(e: React.DragEvent, date: string) {
    e.preventDefault();
    setOver(null);
    const it = find(e.dataTransfer.getData(DRAG_TYPE));
    if (it) moveItem(it, date);
  }

  // The red "now" line: from the shared clock (useNow), so it follows the time live
  const nowMins = now ? now.getHours() * 60 + now.getMinutes() : null;
  const single = days.length === 1;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
      {/* Day headers + all-day row */}
      <div className="grid border-b border-border" style={{ gridTemplateColumns: `3.25rem repeat(${days.length}, minmax(0, 1fr))` }}>
        <div className="border-r border-border" />
        {days.map((d) => {
          const isToday = d === today;
          return (
            <button
              key={d}
              type="button"
              onClick={() => (single ? onOpenDay(d) : onGoToDay(d))}
              className={cn("flex items-baseline justify-center gap-1.5 border-r border-border py-2 text-sm last:border-r-0 hover:bg-muted/50", single && "justify-start px-4")}
            >
              <span className="text-xs text-muted-foreground">{toDate(d).toLocaleDateString("en-GB", { weekday: single ? "long" : "short" })}</span>
              <span className={cn("grid size-7 place-items-center rounded-full tabular-nums", isToday && "bg-gradient-brand font-semibold text-primary-foreground")}>{toDate(d).getDate()}</span>
              {visible.has("habit") && <HabitBadge {...habitProgress(byDate.get(d))} date={d} today={today} future={single} className="self-center max-sm:hidden" />}
            </button>
          );
        })}

        <div className="border-r border-t border-border px-1 py-1.5 text-right text-2xs text-muted-foreground">all-day</div>
        {days.map((d) => {
          const items = all(d).filter((i) => !i.start);
          const limit = single ? 50 : 4;
          return (
            <DayMenu key={d} date={d} onOpenDay={() => onOpenDay(d)} onGoToDay={() => onGoToDay(d)}>
              <div
                onClick={() => onOpenDay(d)}
                onDragOver={(e) => {
                  if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
                  e.preventDefault();
                  setOver(d);
                }}
                onDragLeave={() => setOver((o) => (o === d ? null : o))}
                onDrop={(e) => dropAllDay(e, d)}
                className={cn(
                  "flex min-h-10 min-w-0 cursor-pointer flex-col gap-px border-r border-t border-border p-1 last:border-r-0",
                  single && "flex-row flex-wrap gap-1",
                  over === d && "bg-primary/10",
                )}
              >
                {items.slice(0, limit).map((it) => (
                  <ItemChip key={it.key} item={it} past={d < today && it.kind !== "task" && it.kind !== "habit" && it.kind !== "occasion"} className={single && it.kind !== "occasion" ? "border border-border" : undefined} showMeta={single} />
                ))}
                {items.length > limit && <span className="px-1.5 text-2xs text-muted-foreground">+ {items.length - limit} more</span>}
              </div>
            </DayMenu>
          );
        })}
      </div>

      {/* 24-hour timeline */}
      <div ref={scroller} className="relative max-h-[min(70dvh,44rem)] overflow-y-auto overscroll-contain">
        <div className="grid" style={{ gridTemplateColumns: `3.25rem repeat(${days.length}, minmax(0, 1fr))`, height: HOUR_PX * 24 }}>
          {/* Hour labels */}
          <div className="relative border-r border-border">
            {Array.from({ length: 23 }, (_, h) => (
              <span key={h} className="absolute right-1.5 -translate-y-1/2 text-2xs tabular-nums text-muted-foreground" style={{ top: (h + 1) * HOUR_PX }}>
                {String(h + 1).padStart(2, "0")}:00
              </span>
            ))}
          </div>

          {days.map((d) => {
            const timed = all(d).filter((i) => i.start);
            const cols = layout(timed);
            const isToday = d === today;
            return (
              <div
                key={d}
                data-col-date={d}
                className={cn("relative border-r border-border last:border-r-0", drag && drag.date === d && drag.mode === "move" && "bg-primary/[0.04]")}
                style={{ backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${HOUR_PX - 1}px, var(--border) ${HOUR_PX - 1}px, var(--border) ${HOUR_PX}px)` }}
                onDoubleClick={(e) => {
                  // Quick create at the clicked time
                  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                  const mins = snap(((e.clientY - rect.top) / HOUR_PX) * 60);
                  create.task(d, fromMinutes(Math.min(mins, 23 * 60)));
                }}
                title="Double-click to add a task at this time"
              >
                {isToday && nowMins != null && (
                  <div className="pointer-events-none absolute inset-x-0 z-20 flex items-center" style={{ top: (nowMins / 60) * HOUR_PX }} aria-hidden>
                    <span className="-ml-1 size-2 rounded-full bg-destructive" />
                    <span className="h-px flex-1 bg-destructive" />
                  </div>
                )}

                {timed.map((it) => {
                  const pos = cols.get(it.key)!;
                  // While being dragged to another day the block stays here as a faint ghost
                  // (it holds the pointer capture), and a preview is drawn in the target column
                  const away = drag?.key === it.key && drag.date !== d;
                  const dragging = drag?.key === it.key && !away;
                  const startM = dragging ? drag.start : toMinutes(it.start!);
                  const dur = dragging ? drag.dur : durationOf(it);
                  const color = KIND_META[it.kind].color;
                  return (
                    <motion.div
                      key={it.key}
                      layout={!dragging}
                      transition={SPRING}
                      onPointerDown={(e) => onPointerDown(e, it, "move")}
                      onPointerMove={onPointerMove}
                      onPointerUp={() => onPointerUp(it)}
                      onClick={(e) => e.stopPropagation()}
                      onDoubleClick={(e) => e.stopPropagation()}
                      className={cn(
                        "absolute z-10 overflow-hidden rounded-md border-l-[3px] px-1.5 py-0.5 text-xs leading-tight shadow-sm select-none",
                        it.movable ? "cursor-grab touch-none active:cursor-grabbing" : "cursor-pointer",
                        (it.done || (d < today && it.kind !== "task")) && "opacity-60",
                        dragging && "z-30 shadow-pop ring-2 ring-primary/40",
                        away && "opacity-30",
                      )}
                      style={{
                        top: (startM / 60) * HOUR_PX + 1,
                        height: Math.max(20, (dur / 60) * HOUR_PX - 2),
                        left: `calc(${(pos.col / pos.cols) * 100}% + 2px)`,
                        width: `calc(${100 / pos.cols}% - 4px)`,
                        borderColor: color,
                        background: `color-mix(in oklab, ${color} 16%, var(--card))`,
                      }}
                      title={`${it.title} · ${fromMinutes(startM)}${it.end || dragging ? `–${fromMinutes(startM + dur)}` : ""}`}
                    >
                      <p className={cn("truncate font-medium", it.done && "line-through")}>{it.title}</p>
                      <p className="flex items-center gap-1 truncate tabular-nums text-muted-foreground">
                        {fromMinutes(startM)}
                        {(it.end || (dragging && drag.mode === "resize")) && `–${fromMinutes(startM + dur)}`}
                        
                      </p>
                      {/* Resize the end (single-day timed tasks) */}
                      {(it.kind === "task" || it.kind === "habit") && it.end && !it.span && it.movable && (
                        <span
                          onPointerDown={(e) => onPointerDown(e, it, "resize")}
                          className="absolute inset-x-0 bottom-0 h-2 cursor-ns-resize"
                          aria-hidden
                        />
                      )}
                    </motion.div>
                  );
                })}

                {/* Block being dragged into another day: drawn in its new column */}
                {drag &&
                  drag.date === d &&
                  (() => {
                    const it = find(drag.key);
                    if (!it || it.date === d) return null;
                    const color = KIND_META[it.kind].color;
                    return (
                      <div
                        className="absolute inset-x-0.5 z-30 rounded-md border-l-[3px] px-1.5 py-0.5 text-xs shadow-pop ring-2 ring-primary/40"
                        style={{ top: (drag.start / 60) * HOUR_PX + 1, height: Math.max(20, (drag.dur / 60) * HOUR_PX - 2), borderColor: color, background: `color-mix(in oklab, ${color} 16%, var(--card))` }}
                      >
                        <p className="truncate font-medium">{it.title}</p>
                        <p className="tabular-nums text-muted-foreground">{fromMinutes(drag.start)}</p>
                      </div>
                    );
                  })()}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
