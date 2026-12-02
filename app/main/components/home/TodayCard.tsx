"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ListChecks } from "lucide-react";
import type { TodoTask } from "@/types/Progress/progress";
import { useOptimisticTasks } from "@/app/progress/hooks/useOptimisticTasks";
import { useModal } from "@/providers/Modalprovider";
import { Empty, LINK_BUTTON, Widget } from "./Widget";

const MAX_PRIORITIES = 5;

const dueLabel = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

// Today's progress, open tasks you can tick off right here, and what's next
export function TodayCard({ tasks, upcoming }: { tasks: TodoTask[]; upcoming: TodoTask[] }) {
  const { items, toggle } = useOptimisticTasks(tasks);
  const { open } = useModal();
  const done = items.filter((t) => t.completed).length;
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;
  const openTasks = items.filter((t) => !t.completed);
  const shown = [...openTasks, ...items.filter((t) => t.completed)].slice(0, MAX_PRIORITIES);

  return (
    <Widget title="Today" icon={<ListChecks />} href="/progress" linkLabel="All tasks" className="lg:col-span-2">
      {items.length === 0 ? (
        <Empty
          action={
            <button type="button" onClick={() => open("progress_create", {})} className={LINK_BUTTON}>
              Add a task for today
            </button>
          }
        >
          Nothing planned for today yet.
        </Empty>
      ) : (
        <>
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              <span className="text-2xl font-semibold tabular-nums text-foreground">{done}</span> of {items.length} done
            </p>
            <p className="text-sm text-muted-foreground">
              {openTasks.length === 0 ? "All clear for today" : `${openTasks.length} remaining`}
            </p>
          </div>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-chart-track">
            <motion.div
              className="h-full rounded-full bg-primary"
              initial={false}
              animate={{ width: `${pct}%` }}
              transition={{ type: "spring", stiffness: 160, damping: 26 }}
            />
          </div>

          <ul className="mt-4 -mx-2">
            <AnimatePresence initial={false}>
              {shown.map((t) => (
                <motion.li key={t.id} layout className="rounded-lg transition-colors hover:bg-muted/60">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={t.completed}
                    onClick={() => toggle(t)}
                    className="flex w-full items-center gap-3 px-2 py-2 text-left"
                  >
                    <span
                      className={`grid size-[18px] shrink-0 place-items-center rounded-full border transition-colors ${
                        t.completed ? "border-primary bg-primary" : "border-foreground/25"
                      }`}
                    >
                      {t.completed && <Check className="size-3 text-primary-foreground" strokeWidth={3} />}
                    </span>
                    <span className={`min-w-0 flex-1 truncate text-[15px] ${t.completed ? "text-muted-foreground line-through" : ""}`}>
                      {t.title}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">{t.category}</span>
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          {items.length > MAX_PRIORITIES && (
            <Link href="/progress" className="mt-1 px-0 text-sm text-muted-foreground hover:text-foreground">
              +{items.length - MAX_PRIORITIES} more
            </Link>
          )}
        </>
      )}

      {upcoming.length > 0 && (
        <div className="mt-5 border-t border-border pt-4">
          <p className="mb-2 text-sm text-muted-foreground">Coming up</p>
          <ul className="space-y-1.5">
            {upcoming.slice(0, 3).map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">{t.title}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">{dueLabel(t.date)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Widget>
  );
}
