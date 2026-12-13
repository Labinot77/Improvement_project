"use client";

import { useOptimistic, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, Dumbbell, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useModal } from "@/providers/Modalprovider";
import { ACTIVITY_META, CARDIO_META, INTENSITY_META } from "@/constants/fitness";
import { CARD } from "@/constants/ui";
import { removeActivity } from "@/app/activity/actions/main";
import { keepScroll } from "@/lib/keepScroll";
import { syncFailed } from "@/lib/syncError";
import { EXPAND, LIST_ITEM } from "@/lib/motion";
import { formatKg, formatMins, volumeOf } from "@/app/activity/data/main";
import type { Activity, WorkoutSet } from "@/types/fitness";
import { orThrow } from "@/lib/orThrow";
import { useToday } from "@/lib/today";
import { formatDate } from "@/lib/mics/date";
import { subDays } from "date-fns";

const PAGE = 12;

// "Thu 3 Dec" / "Today" (today from useToday(), so server and device agree)
function dayLabel(date: string, today: string) {
  if (date === today) return "Today";
  if (date === formatDate(subDays(new Date(`${today}T12:00:00`), 1))) return "Yesterday";
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

// Sets grouped by exercise, in order
function grouped(a: Activity) {
  const out: { name: string; sets: Activity["sets"] }[] = [];
  for (const s of a.sets) {
    const g = out.find((x) => x.name === s.exercise);
    if (g) g.sets.push(s);
    else out.push({ name: s.exercise, sets: [s] });
  }
  return out;
}

// "45m · 5.2 km · Hard" / "1h 02m · 4 exercises · 5.1t"
function metaLine(a: Activity) {
  const groups = grouped(a);
  const vol = volumeOf(a);
  return [
    formatMins(a.durationMins),
    a.type !== "Gym" && a.distanceKm ? `${a.distanceKm} km` : null,
    groups.length ? `${groups.length} exercise${groups.length > 1 ? "s" : ""}` : null,
    vol ? formatKg(vol) : null,
    a.cardioType ? `${CARDIO_META[a.cardioType].icon} ${a.cardioMins}m` : null,
    INTENSITY_META[a.intensity].label,
  ]
    .filter(Boolean)
    .join(" · ");
}

type Props = {
  activities: Activity[];
  last: Record<string, Pick<WorkoutSet, "reps" | "weightKg">[]>;
  known: string[];
};

/** Chronological history with details, edit and delete. */
export function WorkoutLog({ activities, last, known }: Props) {
  const today = useToday();
  const { open } = useModal();
  const [, startTransition] = useTransition();
  const [shown, setShown] = useState(PAGE);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [items, remove] = useOptimistic(activities, (state: Activity[], id: string) => state.filter((a) => a.id !== id));

  const edit = (a: Activity) => open("workout_form", { activity: a, last, known });

  // Removed right away; comes back with an error toast if the server fails
  function deleteNow(a: Activity) {
    startTransition(async () => {
      remove(a.id);
      try {
        await keepScroll(() => orThrow(removeActivity(a.id)));
      } catch (err) {
        syncFailed("delete the workout", () => deleteNow(a), err);
      }
    });
  }

  function confirmDelete(a: Activity) {
    open("confirm", {
      title: "Delete workout?",
      description: `${a.workoutName ?? a.type} on ${dayLabel(a.date, today)} will be removed, with its sets. This can't be undone.`,
      confirmLabel: "Delete",
      onConfirm: () => deleteNow(a),
    });
  }

  // Group the visible sessions by day, newest first
  const visible = items.slice(0, shown);
  const days: { date: string; list: Activity[] }[] = [];
  for (const a of visible) {
    const g = days.find((d) => d.date === a.date);
    if (g) g.list.push(a);
    else days.push({ date: a.date, list: [a] });
  }

  return (
    <section className={`${CARD} p-5 sm:p-6`} aria-labelledby="history-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="history-title" className="flex items-baseline gap-2 text-lg font-semibold">
          History <span className="text-sm font-normal text-muted-foreground">{items.length}</span>
        </h2>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-12 text-center">
          <span className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground">
            <Dumbbell className="size-5" />
          </span>
          <p className="max-w-64 text-sm text-muted-foreground">No workouts yet. Log your first session and it will show up here.</p>
          <button
            type="button"
            onClick={() => open("workout_form", { last, known })}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-sm font-medium transition-colors hover:bg-muted active:scale-[0.98]"
          >
            <Plus className="size-4" /> Add workout
          </button>
        </div>
      ) : (
        <div className="mt-4 space-y-5">
          {days.map((d) => (
            <div key={d.date}>
              <h3 className="mb-1.5 text-xs font-medium text-muted-foreground">{dayLabel(d.date, today)}</h3>
              <ul className="space-y-1.5">
                <AnimatePresence initial={false}>
                  {d.list.map((a) => {
                    const meta = ACTIVITY_META[a.type] ?? ACTIVITY_META.Other;
                    const isOpen = expanded === a.id;
                    const groups = grouped(a);
                    const hasDetails = groups.length > 0 || !!a.cardioType || !!a.notes;
                    return (
                      <motion.li key={a.id} layout {...LIST_ITEM} className="overflow-hidden rounded-lg border border-border bg-background/40">
                        <div className="flex items-center gap-1 pr-1.5">
                          <button
                            type="button"
                            onClick={() => (hasDetails ? setExpanded(isOpen ? null : a.id) : edit(a))}
                            aria-expanded={hasDetails ? isOpen : undefined}
                            className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg p-3 text-left transition-colors hover:bg-muted/60"
                          >
                            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-lg" aria-hidden>
                              {meta.icon}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium">{a.workoutName ?? a.type}</span>
                              <span className="block truncate text-xs text-muted-foreground">
                                {a.workoutName && a.workoutName !== a.type ? `${a.type} · ` : ""}
                                {metaLine(a)}
                              </span>
                            </span>
                            {hasDetails && <ChevronDown className={`size-4 shrink-0 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`} />}
                          </button>
                          <DropdownMenu modal={false}>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                aria-label={`Actions for ${a.workoutName ?? a.type} on ${dayLabel(a.date, today)}`}
                                data-touch
                                className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                              >
                                <MoreHorizontal className="size-4" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="min-w-40 rounded-xl border-border bg-popover p-1 shadow-pop">
                              <DropdownMenuItem onSelect={() => edit(a)} className="cursor-pointer gap-2.5 rounded-lg py-2">
                                <Pencil className="size-4 text-muted-foreground" /> Edit
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onSelect={() => confirmDelete(a)} variant="destructive" className="cursor-pointer gap-2.5 rounded-lg py-2">
                                <Trash2 className="size-4" /> Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>

                        <AnimatePresence initial={false}>
                          {isOpen && (
                            <motion.div {...EXPAND} className="overflow-hidden">
                              <div className="space-y-2 border-t border-border px-4 py-3 text-sm">
                                {groups.map((g) => (
                                  <div key={g.name} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                                    <span className="min-w-36 font-medium">{g.name}</span>
                                    <span className="tabular-nums text-muted-foreground">{g.sets.map((s) => `${s.weightKg}×${s.reps}`).join(" · ")}</span>
                                  </div>
                                ))}
                                {a.cardioType && (
                                  <p className="text-muted-foreground">
                                    {CARDIO_META[a.cardioType].icon} {a.cardioType} · {a.cardioMins}m{a.distanceKm ? ` · ${a.distanceKm} km` : ""}
                                  </p>
                                )}
                                {a.notes && <p className="text-muted-foreground">{a.notes}</p>}
                                <button type="button" onClick={() => edit(a)} className="inline-flex cursor-pointer items-center gap-1.5 rounded-md text-xs font-medium text-brand hover:underline">
                                  <Pencil className="size-3" /> Edit workout
                                </button>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
            </div>
          ))}
        </div>
      )}

      {items.length > shown && (
        <button
          type="button"
          onClick={() => setShown((s) => s + PAGE)}
          className="mt-4 h-9 w-full cursor-pointer rounded-lg text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          Show {Math.min(PAGE, items.length - shown)} more
        </button>
      )}
    </section>
  );
}
