"use client";

import { AnimatePresence, motion } from "motion/react";
import { GROW, SPRING } from "@/lib/motion";
import { Check, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useModal } from "@/providers/Modalprovider";

// "09:00–10:00" for timed tasks, "until Fri 5" for multi-day ones; nothing for plain all-day tasks
function timeOf(t: { allDay?: boolean; startTime?: string | null; endTime?: string | null; endDate?: string | null; date: string }) {
  const time = t.allDay === false && t.startTime && t.endTime ? `${t.startTime}–${t.endTime}` : null;
  const until = t.endDate && t.endDate > t.date ? `until ${new Date(`${t.endDate}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric" })}` : null;
  return [time, until].filter(Boolean).join(" ") || null;
}
import type { TodoTask } from "@/types/Progress/progress";

// "Mon, Nov 24"
function shortDate(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

type Props = {
  tasks: TodoTask[];
  onToggle: (t: TodoTask) => void;
  onRemove: (t: TodoTask) => void;
  showDate?: boolean;
};

// Animated task rows with complete + actions menu
export function TaskList({ tasks, onToggle, onRemove, showDate = false }: Props) {
  const { open } = useModal();

  // Ask before deleting
  function confirmDelete(t: TodoTask) {
    open("confirm", {
      title: "Delete task",
      description: `Are you sure you want to delete "${t.title}"? This action cannot be undone.`,
      itemName: `"${t.title}"`,
      onConfirm: () => onRemove(t),
    });
  }

  return (
    <ul className="divide-y divide-border">
      <AnimatePresence initial={false}>
        {tasks.map((t) => (
          <motion.li
            key={t.id}
            layout
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, x: 24, transition: { duration: 0.18 } }}
            transition={SPRING}
            className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-foreground/[0.02] sm:px-6"
          >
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
                  ? { backgroundImage: "var(--gradient-brand)", borderColor: "transparent" }
                  : { borderColor: "color-mix(in oklab, var(--foreground) 32%, transparent)" }
              }
            >
              <AnimatePresence>
                {t.completed && (
                  <>
                    <motion.span
                      key="check"
                      initial={{ scale: 0, rotate: -45 }}
                      animate={{ scale: 1, rotate: 0 }}
                      exit={{ scale: 0 }}
                      transition={SPRING}
                    >
                      <Check className="size-4 text-primary-foreground" strokeWidth={3} />
                    </motion.span>
                    {/* Ripple on complete */}
                    <motion.span
                      key="ripple"
                      initial={{ scale: 1, opacity: 0.6 }}
                      animate={{ scale: 2.2, opacity: 0 }}
                      transition={GROW}
                      className="pointer-events-none absolute inset-0 rounded-full"
                      style={{ backgroundImage: "var(--gradient-brand)" }}
                    />
                  </>
                )}
              </AnimatePresence>
            </motion.button>

            <div className="min-w-0 flex-1">
              <p
                className={`truncate text-lg transition-colors duration-300 ${
                  t.completed ? "text-muted-foreground/75 line-through" : "text-foreground"
                }`}
              >
                {t.title}
              </p>
              {(showDate || t.description || timeOf(t)) && (
                <p className="truncate text-sm text-muted-foreground/75">
                  {[showDate ? shortDate(t.date) : null, timeOf(t), t.description].filter(Boolean).join(" · ")}
                </p>
              )}
            </div>

            <span className="hidden shrink-0 rounded-lg bg-foreground/[0.06] px-3 py-1 text-sm text-muted-foreground sm:inline-flex">
              {t.category}
            </span>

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
                <DropdownMenuItem
                  onSelect={() => confirmDelete(t)}
                  className="gap-2 text-destructive focus:bg-destructive/10 focus:text-destructive"
                >
                  <Trash2 className="size-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
