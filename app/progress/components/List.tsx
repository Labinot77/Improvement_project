"use client";

import { AnimatePresence, motion } from "motion/react";
import { GROW, SPRING } from "@/lib/motion";
import { Bell, Check, MoreHorizontal, Pencil, Repeat, ShieldCheck, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useModal } from "@/providers/Modalprovider";
import { cn } from "@/lib/utils";
import { describeRecurrence } from "@/lib/recurrence";
import { NON_NEGOTIABLE_COLOR, PRIORITY_LABEL } from "@/constants/progress/tasks";
import type { DeleteScope, TodoTask } from "@/types/Progress/progress";

/** "09:00", "09:00–10:00", "until Fri 5"; nothing for plain all-day tasks */
export function timeOf(t: Pick<TodoTask, "allDay" | "startTime" | "endTime" | "endDate" | "date">) {
  const time = t.allDay === false && t.startTime ? (t.endTime ? `${t.startTime}–${t.endTime}` : t.startTime) : null;
  const until = t.endDate && t.endDate > t.date ? `until ${new Date(`${t.endDate}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric" })}` : null;
  return [time, until].filter(Boolean).join(" ") || null;
}

/** "Mon 24 Nov" */
export const shortDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

/**
 * Ask before deleting. A recurring task asks what to delete (this occurrence, this and later
 * ones, or all of it); a one-off task just confirms.
 */
export function useDeleteTask() {
  const { open } = useModal();
  return (t: TodoTask, onRemove: (t: TodoTask, scope: DeleteScope) => void) => {
    if (t.seriesId) return open("task_delete", { task: t, onConfirm: (scope) => onRemove(t, scope) });
    open("confirm", {
      title: "Delete task",
      description: `"${t.title}" will be deleted. This can't be undone.`,
      itemName: `"${t.title}"`,
      onConfirm: () => onRemove(t, "occurrence"),
    });
  };
}

type Props = {
  tasks: TodoTask[];
  onToggle: (t: TodoTask) => void;
  onRemove: (t: TodoTask, scope: DeleteScope) => void;
  showDate?: boolean;
  /** Tighter rows (dashboard) */
  compact?: boolean;
};

/** Animated task rows: tick, details, and an actions menu */
export function TaskList({ tasks, onToggle, onRemove, showDate = false, compact = false }: Props) {
  const { open } = useModal();
  const confirmDelete = useDeleteTask();

  return (
    <ul className="divide-y divide-border">
      <AnimatePresence initial={false}>
        {tasks.map((t) => {
          const nn = !!t.nonNegotiable;
          const meta = [showDate ? shortDate(t.date) : null, timeOf(t), t.recurrence ? describeRecurrence(t.recurrence).replace(/, until.*|, \d+ times/, "") : null].filter(Boolean).join(" · ");
          return (
            <motion.li
              key={`${t.id}|${t.date}`}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: 24, transition: { duration: 0.18 } }}
              transition={SPRING}
              className={cn("group relative flex items-center gap-3 transition-colors hover:bg-foreground/[0.02] sm:gap-4", compact ? "px-4 py-2.5" : "px-4 py-3.5 sm:px-6")}
            >
              {/* Non-negotiables: a coloured edge, so they stand out in a mixed list */}
              {nn && <span aria-hidden className="absolute inset-y-2 left-0 w-[3px] rounded-r-full" style={{ background: NON_NEGOTIABLE_COLOR }} />}
              <motion.button
                type="button"
                whileTap={{ scale: 0.8 }}
                whileHover={{ scale: 1.08 }}
                aria-pressed={t.completed}
                aria-label={t.completed ? `Mark "${t.title}" as not done` : `Mark "${t.title}" as done`}
                onClick={() => onToggle(t)}
                className="relative grid size-7 shrink-0 place-items-center rounded-full border-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                style={
                  t.completed
                    ? { backgroundImage: nn ? undefined : "var(--gradient-brand)", background: nn ? NON_NEGOTIABLE_COLOR : undefined, borderColor: "transparent" }
                    : { borderColor: nn ? NON_NEGOTIABLE_COLOR : "color-mix(in oklab, var(--foreground) 32%, transparent)" }
                }
              >
                <AnimatePresence>
                  {t.completed && (
                    <>
                      <motion.span key="check" initial={{ scale: 0, rotate: -45 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={SPRING}>
                        <Check className="size-4 text-primary-foreground" strokeWidth={3} />
                      </motion.span>
                      <motion.span
                        key="ripple"
                        initial={{ scale: 1, opacity: 0.6 }}
                        animate={{ scale: 2.2, opacity: 0 }}
                        transition={GROW}
                        className="pointer-events-none absolute inset-0 rounded-full"
                        style={{ background: nn ? NON_NEGOTIABLE_COLOR : "var(--gradient-brand)" }}
                      />
                    </>
                  )}
                </AnimatePresence>
              </motion.button>

              <button type="button" onClick={() => open("progress_create", { task: t })} className="min-w-0 flex-1 text-left">
                <span className={cn("flex items-center gap-2", compact ? "text-sm" : "text-base sm:text-lg")}>
                  <span className={cn("truncate transition-colors duration-300", t.completed ? "text-muted-foreground/75 line-through" : "text-foreground")}>{t.title}</span>
                  {nn && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 text-2xs font-medium leading-5" style={{ color: NON_NEGOTIABLE_COLOR, background: `color-mix(in oklab, ${NON_NEGOTIABLE_COLOR} 13%, transparent)` }}>
                      <ShieldCheck className="size-3" /> Must do
                    </span>
                  )}
                </span>
                {(meta || t.description || t.reminder) && (
                  <span className="flex items-center gap-1.5 truncate text-xs text-muted-foreground/80 sm:text-sm">
                    {t.recurrence && <Repeat className="size-3 shrink-0" aria-label="Repeats" />}
                    {t.reminder && <Bell className="size-3 shrink-0" aria-label="Has a reminder" />}
                    <span className="truncate">{[meta, t.description].filter(Boolean).join(" · ")}</span>
                  </span>
                )}
              </button>

              {t.priority && !compact ? (
                <span className="hidden shrink-0 text-xs text-muted-foreground lg:inline" title={`${PRIORITY_LABEL[t.priority]} priority`}>
                  {"!".repeat(4 - t.priority)}
                </span>
              ) : null}
              {!compact && <span className="hidden shrink-0 rounded-lg bg-foreground/[0.06] px-2.5 py-0.5 text-xs text-muted-foreground sm:inline-flex">{t.category}</span>}

              {/* modal={false} avoids a Radix bug when a dialog opens from a menu item */}
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={`Actions for "${t.title}"`}
                    className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground/75 transition-colors hover:bg-foreground/[0.06] hover:text-foreground data-[state=open]:bg-foreground/[0.06] data-[state=open]:text-foreground"
                  >
                    <MoreHorizontal className="size-5" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-40 rounded-xl">
                  <DropdownMenuItem onSelect={() => open("progress_create", { task: t })} className="gap-2">
                    <Pencil className="size-4" />
                    Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => confirmDelete(t, onRemove)} className="gap-2 text-destructive focus:bg-destructive/10 focus:text-destructive">
                    <Trash2 className="size-4" />
                    Delete…
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ul>
  );
}
