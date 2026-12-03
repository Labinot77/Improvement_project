"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, Reorder, motion, useDragControls } from "motion/react";
import { SPRING_SOFT } from "@/lib/motion";
import { Check, ChevronLeft, ChevronRight, GripVertical, Plus, X } from "lucide-react";
import { today } from "@/lib/mics/date";
import type { RoutineChecks, RoutineItem } from "@/types/Routine/routine";
import { useRoutine } from "../hooks/useRoutine";
import {
  DAY_PRESETS,
  ROUTINE_COLOR,
  WEEKDAYS,
  WEEKS_BACK,
  weekDates,
  weekRangeLabel,
  weekdayOf,
} from "../data/routine";

const SURFACE = "rounded-xl border border-border bg-card";

// Weekly non-negotiables: the same things on the same days, every week.
// Desktop shows all seven days; mobile shows one day at a time.
export function WeeklyRoutine({ items: initialItems, checks: initialChecks }: { items: RoutineItem[]; checks: RoutineChecks }) {
  const routine = useRoutine({ items: initialItems, checks: initialChecks });
  const [offset, setOffset] = useState(0); // 0 = this week, -1 = last week …
  const todayISO = today();
  const todayIdx = weekdayOf(new Date());
  const [selected, setSelected] = useState(todayIdx); // mobile day

  const days = useMemo(() => weekDates(offset), [offset]);
  const byDay = useMemo(
    () => WEEKDAYS.map((_, d) => routine.items.filter((i) => i.weekday === d)),
    [routine.items],
  );

  // Week progress counts only days that have happened
  const due = days.flatMap((d) => (d.date <= todayISO ? byDay[d.weekday].map((i) => ({ i, date: d.date })) : []));
  const done = due.filter(({ i, date }) => routine.isDone(i.id, date)).length;
  const todayItems = offset === 0 ? byDay[todayIdx] : [];
  const todayDone = todayItems.filter((i) => routine.isDone(i.id, todayISO)).length;

  return (
    <section aria-labelledby="routine-title">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="routine-title" className="text-lg font-semibold">
            Non-negotiables
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">The same things, on the same days, every week.</p>
        </div>

        <div className="flex items-center gap-1">
          <WeekArrow dir="prev" disabled={offset <= -WEEKS_BACK} onClick={() => setOffset((o) => o - 1)} />
          <button
            type="button"
            onClick={() => setOffset(0)}
            disabled={offset === 0}
            className="min-w-36 rounded-lg px-3 py-1.5 text-center text-sm tabular-nums text-foreground/80 transition enabled:hover:bg-foreground/[0.05] disabled:cursor-default"
            title={offset === 0 ? undefined : "Back to this week"}
          >
            {offset === 0 ? "This week" : offset === -1 ? "Last week" : "Week of"}
            <span className="block text-2xs text-muted-foreground">{weekRangeLabel(days)}</span>
          </button>
          <WeekArrow dir="next" disabled={offset >= 0} onClick={() => setOffset((o) => Math.min(0, o + 1))} />
        </div>
      </div>

      <div className={`${SURFACE} overflow-hidden`}>
        {/* Progress + add */}
        <div className="space-y-5 border-b border-border p-5 sm:p-6">
          <WeekProgress done={done} total={due.length} todayDone={todayDone} todayTotal={todayItems.length} range={weekRangeLabel(days)} />
          <Composer defaultDay={selected} onAdd={routine.add} />
          {routine.error && (
            <p role="alert" className="text-sm text-destructive">
              {routine.error}
            </p>
          )}
        </div>

        {/* Mobile: day strip + one day */}
        <div className="lg:hidden">
          <div className="grid grid-cols-7 gap-1 border-b border-border px-3 py-3">
            {days.map((d) => {
              const list = byDay[d.weekday];
              const allDone = list.length > 0 && d.date <= todayISO && list.every((i) => routine.isDone(i.id, d.date));
              return (
                <button
                  key={d.date}
                  type="button"
                  onClick={() => setSelected(d.weekday)}
                  aria-pressed={selected === d.weekday}
                  className={`flex flex-col items-center gap-1 rounded-xl py-2 transition ${
                    selected === d.weekday ? "bg-foreground/[0.06]" : "hover:bg-foreground/[0.03]"
                  }`}
                >
                  <span className="text-2xs text-muted-foreground">{WEEKDAYS[d.weekday].slice(0, 1)}</span>
                  <DayNumber day={d.day} isToday={d.date === todayISO} />
                  <span
                    className="size-1.5 rounded-full"
                    style={{ background: allDone ? ROUTINE_COLOR : list.length ? "color-mix(in oklab, var(--foreground) 24%, transparent)" : "transparent" }}
                  />
                </button>
              );
            })}
          </div>
          <DayColumn
            key={days[selected].date}
            {...days[selected]}
            items={byDay[selected]}
            todayISO={todayISO}
            routine={routine}
            showHeader={false}
          />
        </div>

        {/* Desktop: the whole week */}
        <div className="hidden grid-cols-7 divide-x divide-border lg:grid">
          {days.map((d) => (
            <DayColumn key={d.date} {...d} items={byDay[d.weekday]} todayISO={todayISO} routine={routine} showHeader />
          ))}
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */

type Routine = ReturnType<typeof useRoutine>;

function DayNumber({ day, isToday }: { day: number; isToday: boolean }) {
  return (
    <span
      className={`grid size-7 place-items-center rounded-full text-sm tabular-nums ${isToday ? "bg-gradient-brand font-medium text-primary-foreground" : "text-foreground/80"}`}
    >
      {day}
    </span>
  );
}

function DayColumn({
  weekday,
  date,
  day,
  items,
  todayISO,
  routine,
  showHeader,
}: {
  weekday: number;
  date: string;
  day: number;
  items: RoutineItem[];
  todayISO: string;
  routine: Routine;
  showHeader: boolean;
}) {
  const [adding, setAdding] = useState(false);
  // Order while dragging; saved (optimistically) when the drag ends
  const [dragOrder, setDragOrder] = useState<RoutineItem[] | null>(null);
  const shown = dragOrder ?? items;
  const future = date > todayISO;
  const isToday = date === todayISO;
  const canReorder = items.length > 1 && !items.some((i) => i.id.startsWith("temp-"));

  function commitOrder() {
    if (dragOrder && dragOrder.some((it, idx) => it.id !== items[idx]?.id)) {
      routine.reorder(weekday, dragOrder.map((it) => it.id));
    }
    setDragOrder(null);
  }

  return (
    <div className={`flex flex-col p-3 lg:min-h-56 ${isToday ? "bg-foreground/[0.015]" : ""}`}>
      {showHeader && (
        <div className="mb-2 flex items-center justify-between px-1">
          <span className={`text-xs ${isToday ? "text-foreground" : "text-muted-foreground"}`}>{WEEKDAYS[weekday]}</span>
          <DayNumber day={day} isToday={isToday} />
        </div>
      )}

      <Reorder.Group as="ul" axis="y" values={shown} onReorder={setDragOrder} className="flex-1 space-y-0.5">
        <AnimatePresence initial={false}>
          {shown.map((item) => (
            <RoutineRow
              key={item.id}
              item={item}
              done={routine.isDone(item.id, date)}
              future={future}
              canReorder={canReorder}
              onDragEnd={commitOrder}
              onToggle={() => routine.toggle(item.id, date, !routine.isDone(item.id, date))}
              onRemove={() => routine.remove(item.id)}
            />
          ))}
        </AnimatePresence>
        {items.length === 0 && !adding && <li className="px-1 py-2 text-xs text-muted-foreground/75">Nothing set</li>}
      </Reorder.Group>

      {adding ? (
        <InlineAdd
          onAdd={(title) => routine.add(title, [weekday])}
          onClose={() => setAdding(false)}
          label={`Add to ${WEEKDAYS[weekday]}`}
        />
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          aria-label={`Add to ${WEEKDAYS[weekday]}`}
          className="mt-2 flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-muted-foreground transition hover:bg-foreground/[0.04] hover:text-foreground"
        >
          <Plus className="size-3.5" /> Add
        </button>
      )}
    </div>
  );
}

function RoutineRow({
  item,
  done,
  future,
  canReorder,
  onDragEnd,
  onToggle,
  onRemove,
}: {
  item: RoutineItem;
  done: boolean;
  future: boolean;
  canReorder: boolean;
  onDragEnd: () => void;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const pending = item.id.startsWith("temp-");
  const drag = useDragControls();
  const [dragging, setDragging] = useState(false);

  return (
    <Reorder.Item
      value={item}
      // Drag only from the grip, so taps and scrolling still work
      dragListener={false}
      dragControls={drag}
      onDragStart={() => setDragging(true)}
      onDragEnd={() => {
        setDragging(false);
        onDragEnd();
      }}
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: pending ? 0.6 : 1, y: 0 }}
      exit={{ opacity: 0, height: 0, transition: { duration: 0.15 } }}
      whileDrag={{ scale: 1.02, boxShadow: "var(--shadow-pop)" }}
      className={`group relative flex items-start gap-2 rounded-lg px-1 py-1.5 transition-colors hover:bg-foreground/[0.03] ${dragging ? "z-10 bg-elevated" : ""}`}
    >
      {canReorder && (
        <button
          type="button"
          aria-label={`Drag to reorder ${item.title}`}
          onPointerDown={(e) => {
            e.preventDefault();
            drag.start(e);
          }}
          className="-ml-0.5 mt-px grid h-[18px] w-3 shrink-0 cursor-grab touch-none place-items-center text-muted-foreground/60 active:cursor-grabbing [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
        >
          <GripVertical className="size-3.5" />
        </button>
      )}
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={`${done ? "Undo" : "Done:"} ${item.title}`}
        disabled={future || pending}
        title={future ? "You can tick this off on the day" : undefined}
        onClick={onToggle}
        className="mt-px grid size-[18px] shrink-0 place-items-center rounded-full border transition disabled:cursor-not-allowed disabled:opacity-40"
        style={done ? { backgroundImage: "var(--gradient-brand)", borderColor: "transparent" } : { borderColor: "color-mix(in oklab, var(--foreground) 35%, transparent)" }}
      >
        <AnimatePresence>
          {done && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
              <Check className="size-3 text-primary-foreground" strokeWidth={3} />
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <span className={`min-w-0 flex-1 break-words text-sm leading-snug transition-colors ${done ? "text-muted-foreground line-through decoration-muted-foreground/60" : "text-foreground"}`}>
        {item.title}
      </span>

      <button
        type="button"
        onClick={onRemove}
        disabled={pending}
        aria-label={`Remove ${item.title} from this day`}
        data-touch
        className="grid size-5 shrink-0 place-items-center rounded text-muted-foreground/75 transition hover:bg-foreground/[0.06] hover:text-destructive [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-visible:opacity-100"
      >
        <X className="size-3.5" />
      </button>
    </Reorder.Item>
  );
}

function InlineAdd({ onAdd, onClose, label }: { onAdd: (title: string) => void; onClose: () => void; label: string }) {
  const [title, setTitle] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);

  function submit() {
    if (!title.trim()) return onClose();
    onAdd(title.trim());
    setTitle(""); // stay open to add another
  }

  return (
    <input
      ref={ref}
      value={title}
      aria-label={label}
      placeholder="New, then Enter"
      maxLength={120}
      onChange={(e) => setTitle(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") submit();
        if (e.key === "Escape") onClose();
      }}
      onBlur={() => (title.trim() ? submit() : onClose())}
      className="mt-2 h-8 w-full rounded-lg border border-border bg-foreground/[0.04] px-2 text-sm text-foreground placeholder:text-muted-foreground/75 focus:border-primary/60 focus:outline-none"
    />
  );
}

function WeekProgress({ done, total, todayDone, todayTotal, range }: { done: number; total: number; todayDone: number; todayTotal: number; range: string }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          <span className="text-2xl font-semibold tabular-nums text-foreground">{done}</span>
          <span className="text-muted-foreground"> / {total}</span> kept so far
        </p>
        {todayTotal > 0 ? (
          <p className="text-sm text-muted-foreground">
            Today{" "}
            <span className="tabular-nums text-foreground">
              {todayDone}/{todayTotal}
            </span>
            {todayDone === todayTotal && <span style={{ color: ROUTINE_COLOR }}> · all kept</span>}
          </p>
        ) : (
          <span className="text-xs tabular-nums text-muted-foreground">{range}</span>
        )}
      </div>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-chart-track">
        <motion.div
          className="h-full rounded-full bg-gradient-progress"
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={SPRING_SOFT}
        />
      </div>
    </div>
  );
}

// "Add a non-negotiable" + which days it repeats on
function Composer({ defaultDay, onAdd }: { defaultDay: number; onAdd: (title: string, days: number[]) => void }) {
  const [title, setTitle] = useState("");
  const [picked, setPicked] = useState<number[]>([defaultDay]);

  const toggleDay = (d: number) => setPicked((p) => (p.includes(d) ? p.filter((x) => x !== d) : [...p, d].sort()));
  const same = (a: readonly number[]) => a.length === picked.length && a.every((d) => picked.includes(d));

  function submit() {
    if (!title.trim() || !picked.length) return;
    onAdd(title.trim(), picked);
    setTitle("");
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex flex-col gap-3 lg:flex-row lg:items-center"
    >
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Add a non-negotiable, e.g. Gym, Read 20 pages"
        aria-label="New non-negotiable"
        maxLength={120}
        className="h-10 w-full min-w-0 shrink-0 rounded-lg lg:w-auto lg:flex-1 border border-border bg-foreground/[0.03] px-3.5 text-sm text-foreground placeholder:text-muted-foreground/75 transition focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/15"
      />

      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Repeat on" className="flex gap-1">
          {WEEKDAYS.map((w, d) => {
            const on = picked.includes(d);
            return (
              <button
                key={w}
                type="button"
                onClick={() => toggleDay(d)}
                aria-pressed={on}
                aria-label={w}
                className={`size-8 rounded-lg text-xs transition ${on ? "font-medium text-primary-foreground" : "bg-foreground/[0.04] text-muted-foreground hover:text-foreground"}`}
                style={on ? { background: ROUTINE_COLOR } : undefined}
              >
                {w.slice(0, 1)}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-1">
          {DAY_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setPicked([...p.days])}
              className={`h-8 rounded-lg px-2.5 text-xs transition ${
                same(p.days) ? "bg-foreground/[0.08] text-foreground" : "text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <button
          type="submit"
          disabled={!title.trim() || !picked.length}
          className="ml-auto flex h-10 items-center gap-1.5 rounded-lg bg-gradient-brand px-4 text-sm font-medium text-primary-foreground shadow-glow transition hover:bg-gradient-brand-hover disabled:opacity-40 lg:ml-0"
        >
          <Plus className="size-4" /> Add
        </button>
      </div>
    </form>
  );
}

function WeekArrow({ dir, disabled, onClick }: { dir: "prev" | "next"; disabled: boolean; onClick: () => void }) {
  const Icon = dir === "prev" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={dir === "prev" ? "Previous week" : "Next week"}
      className="grid size-8 place-items-center rounded-lg text-muted-foreground transition hover:bg-foreground/[0.05] hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
    >
      <Icon className="size-4" />
    </button>
  );
}
