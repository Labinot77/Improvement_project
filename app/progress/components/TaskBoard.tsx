"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowDownUp, Bell, ChevronRight, Plus, Repeat, ShieldCheck } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useModal } from "@/providers/Modalprovider";
import { cn } from "@/lib/utils";
import { replaceQuery } from "@/lib/urlState";
import { describeRecurrence } from "@/lib/recurrence";
import { CARD } from "@/constants/progress/template";
import { NON_NEGOTIABLE_COLOR, PRIORITY_LABEL } from "@/constants/progress/tasks";
import { TaskList, shortDate } from "./List";
import { useTasks } from "./TodayProvider";
import type { TaskSeries, TodoTask } from "@/types/Progress/progress";

/*
 * The unified task list: one-off tasks, recurring tasks and non-negotiables together.
 * Views: Today · Upcoming (next 14 days) · All (everything still to do, and each recurring task
 * once) · Done (last 30 days). Filters for non-negotiables and recurring tasks, grouping and
 * sorting. A link like /progress?task=<id>&date=<day> (from a notification) opens that task.
 */

type View = "today" | "upcoming" | "all" | "done";
type Group = "date" | "priority" | "category" | "none";
type Sort = "time" | "priority" | "title";

const VIEWS: { id: View; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "all", label: "All" },
  { id: "done", label: "Done" },
];

/** An occurrence of a series as a task (for opening it from the "All" view or a notification) */
export function occurrenceOf(s: TaskSeries, date: string): TodoTask {
  return {
    id: `s:${s.id}:${date}`,
    title: s.title,
    description: s.description,
    category: s.category,
    completed: false,
    date,
    priority: s.priority,
    allDay: s.allDay,
    startTime: s.startTime,
    endTime: s.endTime,
    nonNegotiable: s.nonNegotiable,
    reminder: s.reminder,
    seriesId: s.id,
    occurrenceDate: date,
    recurrence: s.recurrence,
  };
}

export function TaskBoard({ series }: { series: TaskSeries[] }) {
  const { items, toggle, remove, today, todayItems } = useTasks();
  const { open } = useModal();
  const params = useSearchParams();
  const [view, setView] = useState<View>("today");
  const [onlyMust, setOnlyMust] = useState(false);
  const [onlyRecurring, setOnlyRecurring] = useState(false);
  const [group, setGroup] = useState<Group>("date");
  const [sort, setSort] = useState<Sort>("time");

  // Open the task a notification points at, once
  useEffect(() => {
    const id = params.get("task");
    const date = params.get("date");
    if (!id) return;
    const hit = items.find((t) => t.id === id && (!date || t.date === date)) ?? items.find((t) => t.id === id);
    const m = /^s:([0-9a-f-]{36}):(\d{4}-\d{2}-\d{2})$/i.exec(id);
    const s = m ? series.find((x) => x.id === m[1]) : null;
    const task = hit ?? (s && m ? (items.find((t) => t.seriesId === s.id && t.date === m[2]) ?? occurrenceOf(s, m[2])) : null);
    if (task) open("progress_create", { task });
    // Only our own parameters go (others, like a notification's ?n=, are someone else's)
    const rest = Object.fromEntries([...new URLSearchParams(window.location.search)].filter(([k]) => k !== "task" && k !== "date"));
    replaceQuery(rest);
    // Only on arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filter = (t: TodoTask) => (!onlyMust || t.nonNegotiable) && (!onlyRecurring || !!t.seriesId);
  const overdue = useMemo(() => items.filter((t) => !t.seriesId && !t.completed && t.date < today && !(t.endDate && t.endDate >= today)), [items, today]);

  const lists = {
    today: todayItems,
    upcoming: items.filter((t) => t.date > today),
    all: items.filter((t) => !t.seriesId && !t.completed),
    done: items.filter((t) => t.completed && t.date <= today).sort((a, b) => b.date.localeCompare(a.date)),
  };
  const counts = { today: todayItems.length, upcoming: lists.upcoming.length, all: lists.all.length + series.length, done: lists.done.length };
  const shown = lists[view].filter(filter);
  const shownSeries = view === "all" ? series.filter((s) => !onlyMust || s.nonNegotiable) : [];

  const groups = groupTasks(sortTasks(shown, sort), view === "today" ? (group === "date" ? "none" : group) : group, today);
  const todayDone = todayItems.filter((t) => t.completed).length;

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={view} onValueChange={(v) => setView(v as View)}>
          <TabsList aria-label="Which tasks">
            {VIEWS.map((v) => (
              <TabsTrigger key={v.id} value={v.id} className="px-3 text-xs">
                {v.label}
                <span className="tabular-nums text-muted-foreground">{counts[v.id]}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-1.5">
          <FilterChip on={onlyMust} onClick={() => setOnlyMust((v) => !v)} color={NON_NEGOTIABLE_COLOR} icon={<ShieldCheck className="size-3.5" />} label="Non-negotiables" />
          <FilterChip on={onlyRecurring} onClick={() => setOnlyRecurring((v) => !v)} icon={<Repeat className="size-3.5" />} label="Recurring" />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" aria-label="Group and sort" className="grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[state=open]:bg-muted">
                <ArrowDownUp className="size-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-44 rounded-xl">
              <DropdownMenuLabel className="text-2xs uppercase tracking-wide text-muted-foreground">Group by</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={group} onValueChange={(v) => setGroup(v as Group)}>
                <DropdownMenuRadioItem value="date">Date</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="priority">Priority</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="category">Category</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="none">No groups</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-2xs uppercase tracking-wide text-muted-foreground">Sort by</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={sort} onValueChange={(v) => setSort(v as Sort)}>
                <DropdownMenuRadioItem value="time">Date and time</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="priority">Priority</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="title">Name</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {view === "today" && todayItems.length > 0 && (
        <p className="mb-2 text-xs text-muted-foreground">
          {todayDone} of {todayItems.length} done{overdue.length ? ` · ${overdue.length} overdue in All` : ""}
        </p>
      )}

      <div className={cn(CARD, "overflow-hidden")}>
        {groups.length === 0 && shownSeries.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-10 text-center text-muted-foreground">
            <p>{emptyText(view, onlyMust, onlyRecurring, items.length > 0)}</p>
            {view !== "done" && (
              <button type="button" onClick={() => open("progress_create", { nonNegotiable: onlyMust, repeat: onlyRecurring ? "daily" : undefined })} className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground underline-offset-2 hover:underline">
                <Plus className="size-4" /> Add a task
              </button>
            )}
          </div>
        ) : (
          <>
            {groups.map((g) => (
              <div key={g.key}>
                {g.label && <h3 className="border-b border-border bg-muted/40 px-4 py-1.5 text-2xs font-medium uppercase tracking-wide text-muted-foreground sm:px-6">{g.label}</h3>}
                <TaskList tasks={g.tasks} onToggle={toggle} onRemove={remove} showDate={view !== "today" && group !== "date"} />
              </div>
            ))}
            {shownSeries.length > 0 && (
              <div>
                <h3 className="border-y border-border bg-muted/40 px-4 py-1.5 text-2xs font-medium uppercase tracking-wide text-muted-foreground sm:px-6">Recurring · {shownSeries.length}</h3>
                <ul className="divide-y divide-border">
                  {shownSeries.map((s) => (
                    <li key={s.id}>
                      <button type="button" onClick={() => open("progress_create", { task: occurrenceOf(s, s.next ?? s.recurrence.startDate), scope: "series" })} className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-foreground/[0.02] sm:px-6">
                        <span className="grid size-7 shrink-0 place-items-center rounded-full" style={{ color: s.nonNegotiable ? NON_NEGOTIABLE_COLOR : "var(--muted-foreground)", background: s.nonNegotiable ? `color-mix(in oklab, ${NON_NEGOTIABLE_COLOR} 13%, transparent)` : "var(--muted)" }}>
                          {s.nonNegotiable ? <ShieldCheck className="size-3.5" /> : <Repeat className="size-3.5" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{s.title}</span>
                          <span className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                            {s.reminder && <Bell className="size-3 shrink-0" />}
                            {describeRecurrence(s.recurrence)}
                            {s.startTime ? ` · ${s.startTime}` : ""} · {s.next ? `next ${shortDate(s.next)}` : "ended"}
                          </span>
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function FilterChip({ on, onClick, label, icon, color }: { on: boolean; onClick: () => void; label: string; icon: React.ReactNode; color?: string }) {
  const c = color ?? "var(--primary)";
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn("inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs transition-colors", on ? "font-medium" : "border-border text-muted-foreground hover:bg-muted")}
      style={on ? { color: c, borderColor: `color-mix(in oklab, ${c} 50%, transparent)`, background: `color-mix(in oklab, ${c} 10%, transparent)` } : undefined}
    >
      {icon}
      <span className="max-sm:sr-only">{label}</span>
    </button>
  );
}

function sortTasks(tasks: TodoTask[], sort: Sort) {
  const byTime = (a: TodoTask, b: TodoTask) => a.date.localeCompare(b.date) || Number(!!a.allDay) - Number(!!b.allDay) || (a.startTime ?? "").localeCompare(b.startTime ?? "") || Number(!b.nonNegotiable) - Number(!a.nonNegotiable);
  return [...tasks].sort((a, b) =>
    sort === "priority" ? (a.priority ?? 9) - (b.priority ?? 9) || byTime(a, b) : sort === "title" ? a.title.localeCompare(b.title) || byTime(a, b) : byTime(a, b),
  );
}

function groupTasks(tasks: TodoTask[], group: Group, today: string): { key: string; label: string | null; tasks: TodoTask[] }[] {
  if (group === "none") return tasks.length ? [{ key: "all", label: null, tasks }] : [];
  const keyOf = (t: TodoTask) => (group === "date" ? t.date : group === "priority" ? String(t.priority ?? 9) : t.category);
  const labelOf = (k: string) =>
    group === "date" ? (k === today ? "Today" : k < today ? `Overdue · ${shortDate(k)}` : shortDate(k)) : group === "priority" ? (k === "9" ? "No priority" : `${PRIORITY_LABEL[+k]} priority`) : k;
  const map = new Map<string, TodoTask[]>();
  for (const t of tasks) map.set(keyOf(t), [...(map.get(keyOf(t)) ?? []), t]);
  const keys = [...map.keys()];
  if (group !== "date") keys.sort((a, b) => (group === "priority" ? +a - +b : a.localeCompare(b)));
  return keys.map((k) => ({ key: k, label: labelOf(k), tasks: map.get(k)! }));
}

function emptyText(view: View, must: boolean, recurring: boolean, any: boolean) {
  const what = must ? "non-negotiables" : recurring ? "recurring tasks" : "tasks";
  if (view === "today") return any ? `No ${what} today.` : "No tasks yet. Add your first one.";
  if (view === "upcoming") return `No ${what} in the next two weeks.`;
  if (view === "done") return `No ${what} finished in the last 30 days.`;
  return `No open ${what}.`;
}
