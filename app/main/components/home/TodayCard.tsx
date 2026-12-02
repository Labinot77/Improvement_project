"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarClock, ListChecks, Plus, Sparkles } from "lucide-react";
import type { TodoTask } from "@/types/Progress/progress";
import { useOptimisticTasks } from "@/app/progress/hooks/useOptimisticTasks";
import { useModal } from "@/providers/Modalprovider";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Empty, LINK_BUTTON, Widget } from "./Widget";

const MAX_PRIORITIES = 6;

const dueLabel = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

// The widest card: today's progress, tasks you can tick off here, and deadlines
export function TodayCard({ tasks, upcoming, className }: { tasks: TodoTask[]; upcoming: TodoTask[]; className?: string }) {
  const { items, toggle } = useOptimisticTasks(tasks);
  const { open } = useModal();
  const done = items.filter((t) => t.completed).length;
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;
  const openTasks = items.filter((t) => !t.completed);
  const shown = [...openTasks, ...items.filter((t) => t.completed)].slice(0, MAX_PRIORITIES);
  const allDone = items.length > 0 && openTasks.length === 0;

  return (
    <Widget
      title="Today"
      icon={<ListChecks />}
      href="/progress"
      linkLabel="All tasks"
      highlight
      className={className}
      meta={items.length > 0 && <Badge variant={allDone ? "success" : "secondary"}>{allDone ? "All done" : `${openTasks.length} open`}</Badge>}
    >
      {items.length === 0 ? (
        <Empty
          icon={<Sparkles />}
          action={
            <button type="button" onClick={() => open("progress_create", {})} className={LINK_BUTTON}>
              <Plus /> Add a task
            </button>
          }
        >
          Nothing planned for today. Add the one thing that matters most.
        </Empty>
      ) : (
        <>
          <div className="flex items-end justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              <span className="text-3xl font-semibold tabular-nums tracking-tight text-foreground">{done}</span>
              <span className="ml-1">of {items.length} done</span>
            </p>
            <p className="text-sm tabular-nums text-muted-foreground">{pct}%</p>
          </div>
          <Progress value={pct} className="mt-3 h-2" aria-label="Today's progress" />

          <ul className="-mx-2 mt-4 space-y-0.5">
            <AnimatePresence initial={false}>
              {shown.map((t) => (
                <motion.li key={t.id} layout transition={{ type: "spring", stiffness: 500, damping: 40 }}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-foreground/[0.04]">
                    <Checkbox checked={t.completed} onCheckedChange={() => toggle(t)} aria-label={t.title} />
                    <span
                      className={`min-w-0 flex-1 truncate text-[15px] transition-colors duration-300 ${
                        t.completed ? "text-muted-foreground line-through decoration-muted-foreground/50" : ""
                      }`}
                    >
                      {t.title}
                    </span>
                    <Badge variant="secondary" className="hidden sm:inline-flex">
                      {t.category}
                    </Badge>
                  </label>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          {items.length > MAX_PRIORITIES && (
            <Link href="/progress" className="mt-1 text-sm text-muted-foreground hover:text-foreground">
              +{items.length - MAX_PRIORITIES} more
            </Link>
          )}
        </>
      )}

      {upcoming.length > 0 && (
        <div className="mt-auto pt-5">
          <div className="border-t border-border pt-4">
          <p className="mb-2 flex items-center gap-1.5 text-sm text-muted-foreground">
            <CalendarClock className="size-3.5" /> Coming up
          </p>
          <ul className="space-y-1.5">
            {upcoming.slice(0, 4).map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">{t.title}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">{dueLabel(t.date)}</span>
              </li>
            ))}
          </ul>
          </div>
        </div>
      )}
    </Widget>
  );
}
