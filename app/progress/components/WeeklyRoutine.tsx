"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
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

const SURFACE = "rounded-[14px] border border-white/[0.06] bg-[#16181b]";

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
          <h2 id="routine-title" className="text-lg font-medium">
            Non-negotiables
          </h2>
          <p className="mt-0.5 text-sm text-zinc-500">The same things, on the same days, every week.</p>
        </div>

        <div className="flex items-center gap-1">
          <WeekArrow dir="prev" disabled={offset <= -WEEKS_BACK} onClick={() => setOffset((o) => o - 1)} />
          <button
            type="button"
            onClick={() => setOffset(0)}
            disabled={offset === 0}
            className="min-w-36 rounded-lg px-3 py-1.5 text-center text-sm tabular-nums text-zinc-300 transition enabled:hover:bg-white/[0.05] disabled:cursor-default"
            title={offset === 0 ? undefined : "Back to this week"}
          >
            {offset === 0 ? "This week" : offset === -1 ? "Last week" : "Week of"}
            <span className="block text-[11px] text-zinc-500">{weekRangeLabel(days)}</span>
          </button>
          <WeekArrow dir="next" disabled={offset >= 0} onClick={() => setOffset((o) => Math.min(0, o + 1))} />
        </div>
      </div>

      <div className={`${SURFACE} overflow-hidden`}>
        {/* Progress + add */}
        <div className="space-y-5 border-b border-white/[0.06] p-5 sm:p-6">
          <WeekProgress done={done} total={due.length} todayDone={todayDone} todayTotal={todayItems.length} range={weekRangeLabel(days)} />
          <Composer defaultDay={selected} onAdd={routine.add} />
          {routine.error && (
            <p role="alert" className="text-sm text-red-400">
              {routine.error}
            </p>
          )}
        </div>

        {/* Mobile: day strip + one day */}
        <div className="lg:hidden">
          <div className="grid grid-cols-7 gap-1 border-b border-white/[0.06] px-3 py-3">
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
                    selected === d.weekday ? "bg-white/[0.06]" : "hover:bg-white/[0.03]"
                  }`}
                >
                  <span className="text-[11px] text-zinc-500">{WEEKDAYS[d.weekday].slice(0, 1)}</span>
                  <DayNumber day={d.day} isToday={d.date === todayISO} />
                  <span
                    className="size-1.5 rounded-full"
                    style={{ background: allDone ? ROUTINE_COLOR : list.length ? "rgba(255,255,255,0.15)" : "transparent" }}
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
        <div className="hidden grid-cols-7 divide-x divide-white/[0.06] lg:grid">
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
      className={`grid size-7 place-items-center rounded-full text-sm tabular-nums ${isToday ? "font-medium text-[#11140f]" : "text-zinc-300"}`}
      style={isToday ? { background: ROUTINE_COLOR } : undefined}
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
  const future = date > todayISO;
  const isToday = date === todayISO;

  return (
    <div className={`flex flex-col p-3 lg:min-h-56 ${isToday ? "bg-white/[0.015]" : ""}`}>
      {showHeader && (
        <div className="mb-2 flex items-center justify-between px-1">
          <span className={`text-xs ${isToday ? "text-zinc-200" : "text-zinc-500"}`}>{WEEKDAYS[weekday]}</span>
          <DayNumber day={day} isToday={isToday} />
        </div>
      )}

      <ul className="flex-1 space-y-0.5">
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <RoutineRow
              key={item.id}
              item={item}
              done={routine.isDone(item.id, date)}
              future={future}
              onToggle={() => routine.toggle(item.id, date, !routine.isDone(item.id, date))}
              onRemove={() => routine.remove(item.id)}
            />
          ))}
        </AnimatePresence>
        {items.length === 0 && !adding && <li className="px-1 py-2 text-xs text-zinc-600">Nothing set</li>}
      </ul>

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
          className="mt-2 flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-zinc-500 transition hover:bg-white/[0.04] hover:text-zinc-200"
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
  onToggle,
  onRemove,
}: {
  item: RoutineItem;
  done: boolean;
  future: boolean;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const pending = item.id.startsWith("temp-");

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: pending ? 0.6 : 1, y: 0 }}
      exit={{ opacity: 0, height: 0, transition: { duration: 0.15 } }}
      className="group flex items-start gap-2 rounded-lg px-1 py-1.5 transition-colors hover:bg-white/[0.03]"
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={`${done ? "Undo" : "Done:"} ${item.title}`}
        disabled={future || pending}
        title={future ? "You can tick this off on the day" : undefined}
        onClick={onToggle}
        className="mt-px grid size-[18px] shrink-0 place-items-center rounded-full border transition disabled:cursor-not-allowed disabled:opacity-40"
        style={done ? { background: ROUTINE_COLOR, borderColor: ROUTINE_COLOR } : { borderColor: "rgba(255,255,255,0.22)" }}
      >
        <AnimatePresence>
          {done && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
              <Check className="size-3 text-[#11140f]" strokeWidth={3} />
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <span className={`min-w-0 flex-1 break-words text-sm leading-snug transition-colors ${done ? "text-zinc-500 line-through decoration-zinc-600" : "text-zinc-200"}`}>
        {item.title}
      </span>

      <button
        type="button"
        onClick={onRemove}
        disabled={pending}
        aria-label={`Remove ${item.title} from this day`}
        className="grid size-5 shrink-0 place-items-center rounded text-zinc-600 transition hover:bg-white/[0.06] hover:text-red-300 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-visible:opacity-100"
      >
        <X className="size-3.5" />
      </button>
    </motion.li>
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
      className="mt-2 h-8 w-full rounded-lg border border-white/10 bg-white/[0.04] px-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#91A78B]/60 focus:outline-none"
    />
  );
}

function WeekProgress({ done, total, todayDone, todayTotal, range }: { done: number; total: number; todayDone: number; todayTotal: number; range: string }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm text-zinc-400">
          <span className="text-2xl font-semibold tabular-nums text-zinc-100">{done}</span>
          <span className="text-zinc-500"> / {total}</span> kept so far
        </p>
        {todayTotal > 0 ? (
          <p className="text-sm text-zinc-500">
            Today{" "}
            <span className="tabular-nums text-zinc-200">
              {todayDone}/{todayTotal}
            </span>
            {todayDone === todayTotal && <span style={{ color: ROUTINE_COLOR }}> · all kept</span>}
          </p>
        ) : (
          <span className="text-xs tabular-nums text-zinc-500">{range}</span>
        )}
      </div>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
        <motion.div
          className="h-full rounded-full"
          style={{ background: ROUTINE_COLOR }}
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ type: "spring", stiffness: 160, damping: 26 }}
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
        className="h-10 w-full min-w-0 shrink-0 rounded-[10px] lg:w-auto lg:flex-1 border border-white/10 bg-white/[0.03] px-3.5 text-sm text-zinc-100 placeholder:text-zinc-600 transition focus:border-[#91A78B]/60 focus:outline-none focus:ring-2 focus:ring-[#91A78B]/15"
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
                className={`size-8 rounded-lg text-xs transition ${on ? "font-medium text-[#11140f]" : "bg-white/[0.04] text-zinc-400 hover:text-zinc-100"}`}
                style={on ? { background: ROUTINE_COLOR } : undefined}
              >
                {w.slice(0, 1)}
              </button>
            );
          })}
        </div>

        <div className="flex gap-1">
          {DAY_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setPicked([...p.days])}
              className={`h-8 rounded-lg px-2.5 text-xs transition ${
                same(p.days) ? "bg-white/[0.08] text-zinc-100" : "text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <button
          type="submit"
          disabled={!title.trim() || !picked.length}
          className="ml-auto flex h-10 items-center gap-1.5 rounded-[10px] px-4 text-sm font-medium text-[#11140f] transition hover:opacity-90 disabled:opacity-40 lg:ml-0"
          style={{ background: ROUTINE_COLOR }}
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
      className="grid size-8 place-items-center rounded-lg text-zinc-400 transition hover:bg-white/[0.05] hover:text-zinc-100 disabled:pointer-events-none disabled:opacity-30"
    >
      <Icon className="size-4" />
    </button>
  );
}
