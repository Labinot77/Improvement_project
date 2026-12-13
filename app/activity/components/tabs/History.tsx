"use client";

import { useOptimistic, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, Dumbbell, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useModal } from "@/providers/Modalprovider";
import { ACTIVITY_META, FEEL_LABEL, INTENSITY_META } from "@/constants/fitness";
import { CARD } from "@/constants/ui";
import { removeActivity } from "@/app/activity/actions/main";
import { keepScroll } from "@/lib/keepScroll";
import { syncFailed } from "@/lib/syncError";
import { EXPAND, LIST_ITEM } from "@/lib/motion";
import { dayLabel, formatKg, formatMins, formatSets, setCount, volumeOf } from "@/app/activity/data/main";
import type { Activity } from "@/types/fitness";
import { orThrow } from "@/lib/orThrow";
import { useToday } from "@/lib/today";
import { Empty, TryingBadge } from "../ui";

const PAGE = 15;
const ALL = "__all";

// "1h 02m · 4 exercises · 18 sets · 5.1t · Hard"
function metaLine(a: Activity) {
  const vol = volumeOf(a);
  return [
    formatMins(a.durationMins),
    a.distanceKm ? `${a.distanceKm} km` : null,
    a.entries.length ? `${a.entries.length} exercise${a.entries.length > 1 ? "s" : ""}` : null,
    a.entries.length ? `${setCount(a)} sets` : null,
    vol ? formatKg(vol) : null,
    INTENSITY_META[a.intensity].label,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Every session, newest first; filter by type or exercise, expand for sets, edit or delete */
export function HistoryTab({ activities }: { activities: Activity[] }) {
  const today = useToday();
  const { open } = useModal();
  const [, startTransition] = useTransition();
  const [shown, setShown] = useState(PAGE);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [type, setType] = useState(ALL);
  const [exercise, setExercise] = useState(ALL);
  const [items, remove] = useOptimistic(activities, (state: Activity[], id: string) => state.filter((a) => a.id !== id));

  const types = [...new Set(activities.map((a) => a.type))];
  const exercises = [...new Map(activities.flatMap((a) => a.entries.map((e) => [e.exerciseId, e.name] as const))).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const filtered = items.filter((a) => (type === ALL || a.type === type) && (exercise === ALL || a.entries.some((e) => e.exerciseId === exercise)));

  const edit = (a: Activity) => open("workout_form", { activity: a });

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
  const days: { date: string; list: Activity[] }[] = [];
  for (const a of filtered.slice(0, shown)) {
    const g = days.find((d) => d.date === a.date);
    if (g) g.list.push(a);
    else days.push({ date: a.date, list: [a] });
  }

  if (!activities.length) {
    return (
      <section className={`${CARD} p-5`}>
        <Empty icon={<Dumbbell />}>No sessions in the last year. Start a workout and it will show up here.</Empty>
      </section>
    );
  }

  return (
    <section className={`${CARD} p-5 sm:p-6`} aria-labelledby="history-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 id="history-title" className="flex items-baseline gap-2 text-lg font-semibold">
          History <span className="text-sm font-normal text-muted-foreground">{filtered.length}</span>
        </h2>
        <div className="flex gap-2">
          {types.length > 1 && (
            <Select value={type} onValueChange={(v) => { setType(v); setShown(PAGE); }}>
              <SelectTrigger aria-label="Session type" className="h-9 flex-1 sm:w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All types</SelectItem>
                {types.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {exercises.length > 0 && (
            <Select value={exercise} onValueChange={(v) => { setExercise(v); setShown(PAGE); }}>
              <SelectTrigger aria-label="Exercise" className="h-9 flex-1 sm:w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                <SelectItem value={ALL}>All exercises</SelectItem>
                {exercises.map(([id, name]) => (
                  <SelectItem key={id} value={id}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">No sessions match.</p>
      ) : (
        <div className="mt-4 space-y-5">
          {days.map((d) => (
            <div key={d.date}>
              <h3 className="mb-1.5 text-xs font-medium text-muted-foreground">{dayLabel(d.date, today)}</h3>
              <ul className="space-y-1.5">
                <AnimatePresence initial={false}>
                  {d.list.map((a) => {
                    const isOpen = expanded === a.id;
                    const hasDetails = a.entries.length > 0 || !!a.notes;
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
                              {ACTIVITY_META[a.type]?.icon ?? "⚡"}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium">{a.workoutName ?? a.type}</span>
                              <span className="block truncate text-xs text-muted-foreground">{metaLine(a)}</span>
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
                                {a.entries.map((e, i) => (
                                  <div key={`${e.exerciseId}-${i}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                                    <span className="flex min-w-40 items-center gap-2 font-medium">
                                      {e.name}
                                      {e.status === "trying" && <TryingBadge />}
                                    </span>
                                    <span className="tabular-nums text-muted-foreground">
                                      {formatSets(e.sets, e.measure)}
                                      {e.feel ? ` · felt ${FEEL_LABEL[e.feel].toLowerCase()}` : ""}
                                    </span>
                                  </div>
                                ))}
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

      {filtered.length > shown && (
        <button
          type="button"
          onClick={() => setShown((s) => s + PAGE)}
          className="mt-4 h-9 w-full cursor-pointer rounded-lg text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          Show {Math.min(PAGE, filtered.length - shown)} more
        </button>
      )}
    </section>
  );
}
