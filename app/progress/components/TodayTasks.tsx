"use client";

import { useState } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CARD } from "@/constants/progress/template";
import { TaskList } from "./List";
import { useToday } from "./TodayProvider";

const FILTERS = ["all", "open", "done"] as const;
type Filter = (typeof FILTERS)[number];

// Today's list with All / Open / Done filter
export function TodayTasks() {
  const { items, toggle, remove } = useToday();
  const [filter, setFilter] = useState<Filter>("all");

  const counts = {
    all: items.length,
    open: items.filter((t) => !t.completed).length,
    done: items.filter((t) => t.completed).length,
  };
  const shown = items.filter((t) =>
    filter === "all" ? true : filter === "done" ? t.completed : !t.completed,
  );

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-baseline gap-2 text-lg font-semibold">
          Today
          <span className="text-muted-foreground/75">{items.length}</span>
        </h2>
        <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
          <TabsList aria-label="Filter today's tasks">
            {FILTERS.map((f) => (
              <TabsTrigger key={f} value={f} className="px-3 text-xs capitalize">
                {f}
                <span className="tabular-nums text-muted-foreground">{counts[f]}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      <div className={`${CARD} overflow-hidden`}>
        {shown.length === 0 ? (
          <p className="px-6 py-8 text-center text-muted-foreground">
            {items.length === 0
              ? "No tasks for today yet."
              : filter === "done"
                ? "Nothing finished yet. Pick the smallest one."
                : "All clear. Every task is done."}
          </p>
        ) : (
          <TaskList tasks={shown} onToggle={toggle} onRemove={remove} />
        )}
      </div>
    </section>
  );
}
