"use client";

import { useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDown, ArrowUp, Check, Dumbbell, History, MoreHorizontal, Pencil, Plus, Trash2, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { DatePicker } from "@/components/ui/date-picker";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  FieldMessage,
  ModalBody,
  ModalButton,
  ModalField,
  ModalFooter,
  ModalHeader,
  fieldInvalid,
  modalField,
  modalSelect,
  modalSelectContent,
  modalTextarea,
} from "@/app/components/Modal";
import { keepScroll } from "@/lib/keepScroll";
import { useModal } from "@/providers/Modalprovider";
import { ACTIVITY_COLOR, ACTIVITY_META, ALL_ACTIVITY_TYPES, ALL_INTENSITIES, DISTANCE_TYPES, FEEL_LABEL, INTENSITY_META } from "@/constants/fitness";
import { useToday } from "@/lib/today";
import { cn } from "@/lib/utils";
import { saveWorkout } from "@/app/activity/actions/main";
import { formatSets } from "@/app/activity/data/main";
import type { Activity, ActivityType, Exercise, ExerciseStatus, IntensityLevel, LastSets, Measure, WorkoutSet, WorkoutTemplate } from "@/types/fitness";
import { useLibrary } from "./useLibrary";
import { TryingBadge } from "./ui";

type Props = {
  onOpenChange: (open: boolean) => void;
  /** Pre-selected date (from the week strip or calendar) */
  date?: string;
  /** Start from a template */
  template?: WorkoutTemplate;
  /** Edit this session instead of creating one */
  activity?: Activity;
  /** Start with these exercises from the library */
  exerciseIds?: string[];
  /** Start as this session type */
  type?: ActivityType;
};

type SetDraft = { reps: string; kg: string; secs: string; km: string; mins: string };
type Ref = { id: string; name: string; measure: Measure; status: ExerciseStatus };
type EntryDraft = { key: number; exercise: Ref; feel: number | null; note: string; sets: SetDraft[]; target?: { reps: number | null; secs: number | null } };

const EMPTY: SetDraft = { reps: "", kg: "", secs: "", km: "", mins: "" };
const SET_FIELD = `${modalField} h-9 px-2 text-center tabular-nums`;
const SECTION_TITLE = "text-sm font-medium text-foreground";
let nextKey = 0;

const str = (n: number | null | undefined) => (n ? String(Math.round(n * 100) / 100) : "");

// A logged set as form values
const toDraft = (s: WorkoutSet): SetDraft => ({
  reps: str(s.reps),
  kg: str(s.weightKg),
  secs: str(s.durationSecs),
  km: s.distanceM ? str(s.distanceM / 1000) : "",
  mins: s.durationSecs ? str(Math.round((s.durationSecs / 60) * 10) / 10) : "",
});

// Form values -> a set for the exercise's measure
function toSet(d: SetDraft, measure: Measure): WorkoutSet {
  const n = (v: string) => (Number(v) > 0 ? Number(v) : null);
  return {
    reps: measure === "weight_reps" || measure === "reps" ? n(d.reps) : null,
    weightKg: n(d.kg) ?? 0,
    durationSecs: measure === "time" ? n(d.secs) : measure === "distance_time" && n(d.mins) ? Math.round(Number(d.mins) * 60) : null,
    distanceM: measure === "distance_time" && n(d.km) ? Math.round(Number(d.km) * 1000) : null,
  };
}

// Does a set have what its measure needs?
function filled(d: SetDraft, measure: Measure) {
  switch (measure) {
    case "weight_reps":
    case "reps":
      return Number(d.reps) > 0;
    case "time":
      return Number(d.secs) > 0;
    case "distance_time":
      return Number(d.km) > 0 || Number(d.mins) > 0;
  }
}

// Greyed hint for set i: last time's set, else the template's target
function hintFor(entry: EntryDraft, i: number, last: LastSets): SetDraft {
  const prev = last[entry.exercise.id];
  const p = prev?.[i] ?? prev?.at(-1);
  if (p) return toDraft(p);
  const t = entry.target;
  return { ...EMPTY, reps: str(t?.reps), secs: str(t?.secs), mins: t?.secs ? str(Math.round((t.secs / 60) * 10) / 10) : "" };
}

// A new exercise card with `count` empty sets (as many as last time, else 3)
function newEntry(x: Ref, last: LastSets, count?: number, target?: EntryDraft["target"]): EntryDraft {
  const n = count ?? Math.max(1, Math.min(10, last[x.id]?.length ?? 3));
  return { key: nextKey++, exercise: x, feel: null, note: "", sets: Array.from({ length: n }, () => ({ ...EMPTY })), target };
}

const refOf = (x: Exercise): Ref => ({ id: x.id, name: x.name, measure: x.measure, status: x.status });

/** Drawer: log or edit a session. A gym workout is a list of exercises from your library with their sets. */
export function WorkoutModal({ onOpenChange, date: initialDate, template, activity, exerciseIds, type: initialType }: Props) {
  const today = useToday();
  const { open, setDismissLocked } = useModal();
  const library = useLibrary();
  const last = library.data?.last ?? {};
  const editing = !!activity;

  const [type, setType] = useState<ActivityType>(activity?.type ?? initialType ?? "Gym");
  const [date, setDate] = useState(activity?.date ?? initialDate ?? today);
  const [name, setName] = useState(activity?.workoutName ?? template?.name ?? "");
  const [duration, setDuration] = useState(String(activity?.durationMins ?? 60));
  const [intensity, setIntensity] = useState<IntensityLevel>(activity?.intensity ?? 3);
  const [notes, setNotes] = useState(activity?.notes ?? "");
  const [distance, setDistance] = useState(activity?.distanceKm ? String(activity.distanceKm) : "");
  const templateId = activity ? activity.templateId : (template?.id ?? null);

  const [entries, setEntries] = useState<EntryDraft[]>(() =>
    activity
      ? activity.entries.map((e) => ({
          key: nextKey++,
          exercise: { id: e.exerciseId, name: e.name, measure: e.measure, status: e.status },
          feel: e.feel,
          note: e.note,
          sets: e.sets.map(toDraft),
        }))
      : template
        ? template.exercises.map((e) => newEntry({ id: e.exerciseId, name: e.name, measure: e.measure, status: e.status }, {}, e.sets, { reps: e.reps, secs: e.secs }))
        : [],
  );

  // Exercises passed by id ("Log it") need the library first; added once it arrives
  const [seeded, setSeeded] = useState(!exerciseIds?.length);
  if (!seeded && library.data) {
    setSeeded(true);
    const byId = new Map(library.data.exercises.map((x) => [x.id, x]));
    const lastSets = library.data.last;
    setEntries(exerciseIds!.flatMap((id) => (byId.has(id) ? [newEntry(refOf(byId.get(id)!), lastSets)] : [])));
  }

  const [touched, setTouched] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const isGym = type === "Gym";
  const hasDistance = DISTANCE_TYPES.includes(type);
  const doneSets = entries.reduce((s, e) => s + e.sets.filter((d) => filled(d, e.exercise.measure)).length, 0);

  const errors = {
    date: date > today ? "Pick today or an earlier day." : null,
    duration: Number(duration) > 0 && Number(duration) <= 600 ? null : "Enter minutes between 1 and 600.",
    exercises: isGym && !doneSets ? (entries.length ? "Fill in at least one set. Tap ✓ to use the grey numbers." : "Add an exercise to log it.") : null,
    distance: hasDistance && distance && !(Number(distance) > 0 && Number(distance) <= 1000) ? "Enter a distance between 0 and 1000 km." : null,
  };
  const invalid = Object.values(errors).some(Boolean);
  const show = (key: keyof typeof errors) => (touched ? errors[key] : null);

  const patch = (key: number, fn: (e: EntryDraft) => EntryDraft) => setEntries((xs) => xs.map((e) => (e.key === key ? fn(e) : e)));
  const setField = (key: number, i: number, field: keyof SetDraft, value: string) =>
    patch(key, (e) => ({ ...e, sets: e.sets.map((s, j) => (j === i ? { ...s, [field]: value } : s)) }));
  const move = (key: number, by: -1 | 1) =>
    setEntries((xs) => {
      const i = xs.findIndex((e) => e.key === key);
      const j = i + by;
      if (i < 0 || j < 0 || j >= xs.length) return xs;
      const next = [...xs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  // ✓ on a set: fill its empty fields from the grey hint (or clear it again)
  function tick(e: EntryDraft, i: number) {
    const s = e.sets[i];
    if (filled(s, e.exercise.measure)) return patch(e.key, (d) => ({ ...d, sets: d.sets.map((x, j) => (j === i ? { ...EMPTY } : x)) }));
    const h = hintFor(e, i, last);
    const merged = Object.fromEntries((Object.keys(EMPTY) as (keyof SetDraft)[]).map((k) => [k, s[k] || h[k]])) as SetDraft;
    patch(e.key, (d) => ({ ...d, sets: d.sets.map((x, j) => (j === i ? merged : x)) }));
  }

  // Same sets as last time, for the whole exercise
  function repeatLast(e: EntryDraft) {
    const prev = last[e.exercise.id];
    if (prev?.length) patch(e.key, (d) => ({ ...d, sets: prev.map(toDraft) }));
  }

  function addExercises() {
    if (!library.data) return;
    open("exercise_picker", {
      exercises: library.data.exercises,
      exclude: entries.map((e) => e.exercise.id),
      onPick: (xs) => {
        xs.forEach(library.add);
        setEntries((cur) => [...cur, ...xs.map((x) => newEntry(refOf(x), last))]);
      },
    });
  }

  function save() {
    setTouched(true);
    if (invalid || pending) return;
    setError("");
    setDismissLocked(true); // Esc / overlay can't close it mid-save
    startTransition(async () => {
      try {
        const res = await keepScroll(() =>
          saveWorkout(activity?.id ?? null, {
            type,
            date,
            workoutName: name,
            durationMins: Number(duration),
            intensity,
            notes,
            distanceKm: hasDistance && distance ? Number(distance) : null,
            templateId,
            entries: isGym
              ? entries.map((e) => ({
                  exerciseId: e.exercise.id,
                  note: e.note,
                  feel: e.feel,
                  sets: e.sets.filter((d) => filled(d, e.exercise.measure)).map((d) => toSet(d, e.exercise.measure)),
                }))
              : [],
          }),
        );
        if (res.error) return setError(res.error); // stays open, input kept
        onOpenChange(false);
      } catch {
        setError("Couldn't reach the server. Your workout is still here, so try again.");
      } finally {
        setDismissLocked(false);
      }
    });
  }

  const details = (
    <section className="space-y-4" aria-labelledby="w-details">
      <h3 id="w-details" className={SECTION_TITLE}>
        Details
      </h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <ModalField label="Date" error={show("date")}>
          <DatePicker value={date} max={today} onChange={setDate} aria-label="Date" />
        </ModalField>
        <ModalField label="Duration (minutes)" htmlFor="w-duration" error={show("duration")}>
          <Input
            id="w-duration"
            type="number"
            inputMode="numeric"
            min={1}
            max={600}
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            aria-invalid={!!show("duration")}
            className={cn(modalField, show("duration") && fieldInvalid)}
          />
        </ModalField>
      </div>
      {hasDistance && (
        <ModalField label={<>Distance <span className="text-muted-foreground/75">(km, optional)</span></>} htmlFor="w-km" error={show("distance")}>
          <Input
            id="w-km"
            type="number"
            inputMode="decimal"
            min={0}
            step={0.1}
            value={distance}
            onChange={(e) => setDistance(e.target.value)}
            placeholder="e.g. 5.2"
            aria-invalid={!!show("distance")}
            className={cn(modalField, "sm:max-w-48", show("distance") && fieldInvalid)}
          />
        </ModalField>
      )}
      <div>
        <span className="mb-2 block text-sm text-muted-foreground">
          Effort · <span className="text-foreground">{INTENSITY_META[intensity].label}</span>
        </span>
        <ToggleGroup type="single" value={String(intensity)} onValueChange={(v) => v && setIntensity(Number(v) as IntensityLevel)} className="flex w-full gap-2" spacing={2} aria-label="Effort">
          {ALL_INTENSITIES.map((lvl) => (
            <ToggleGroupItem
              key={lvl}
              value={String(lvl)}
              title={INTENSITY_META[lvl].label}
              className="h-10 flex-1 cursor-pointer rounded-lg border border-border text-muted-foreground hover:bg-muted data-[state=on]:border-primary/60 data-[state=on]:bg-primary/12 data-[state=on]:text-foreground"
            >
              {lvl}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <ModalField label={<>Title <span className="text-muted-foreground/75">(optional)</span></>} htmlFor="w-name">
        <Input id="w-name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder={isGym ? "Push day" : `Morning ${type.toLowerCase()}`} className={modalField} />
      </ModalField>
      <ModalField label={<>Notes <span className="text-muted-foreground/75">(optional)</span></>} htmlFor="w-notes">
        <Textarea id="w-notes" value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} placeholder="How did it go?" rows={3} className={modalTextarea} />
      </ModalField>
    </section>
  );

  return (
    <>
      <ModalHeader
        icon={editing ? <Pencil /> : <Dumbbell />}
        color={ACTIVITY_COLOR}
        title={editing ? "Edit workout" : template ? template.name : isGym ? "Log workout" : `Log ${type.toLowerCase()}`}
        subtitle={isGym ? "Grey numbers are from last time. Tap ✓ when a set matches." : "Time, effort and how it went."}
        aside={
          <Select value={type} onValueChange={(v) => setType(v as ActivityType)}>
            <SelectTrigger aria-label="Session type" className={cn(modalSelect, "h-9 w-auto gap-2")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent className={modalSelectContent}>
              {ALL_ACTIVITY_TYPES.map((t) => (
                <SelectItem key={t} value={t}>
                  <span aria-hidden>{ACTIVITY_META[t].icon}</span> {t === "Gym" ? "Gym workout" : t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      <ModalBody className="space-y-7">
        {isGym && (
          <section className="space-y-3" aria-labelledby="w-ex">
            <div className="flex items-baseline justify-between gap-3">
              <h3 id="w-ex" className={SECTION_TITLE}>
                Exercises
              </h3>
              {doneSets > 0 && <span className="text-xs text-muted-foreground tabular-nums">{doneSets} sets done</span>}
            </div>

            {library.error && (
              <p className="rounded-lg bg-destructive/8 px-3 py-2 text-sm text-destructive">
                {library.error}{" "}
                <button type="button" onClick={library.retry} className="cursor-pointer font-medium underline">
                  Try again
                </button>
              </p>
            )}

            {!seeded && !library.error ? (
              <Skeleton className="h-40 w-full rounded-lg" />
            ) : (
              <AnimatePresence initial={false}>
                {entries.map((e, idx) => (
                  <motion.div
                    key={e.key}
                    layout
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0 }}
                    className="rounded-lg border border-border bg-muted/40 p-3 sm:p-4"
                  >
                    <div className="flex items-center gap-2">
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 font-medium">
                          <span className="truncate">{e.exercise.name}</span>
                          {e.exercise.status === "trying" && <TryingBadge />}
                        </span>
                        {last[e.exercise.id] && (
                          <span className="block truncate text-xs text-muted-foreground">Last time: {formatSets(last[e.exercise.id], e.exercise.measure)}</span>
                        )}
                      </span>
                      <DropdownMenu modal={false}>
                        <DropdownMenuTrigger asChild>
                          <ModalButton variant="ghost" icon className="size-8" aria-label={`Options for ${e.exercise.name}`}>
                            <MoreHorizontal />
                          </ModalButton>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="min-w-44 rounded-xl border-border bg-popover p-1 shadow-pop">
                          {last[e.exercise.id] && (
                            <DropdownMenuItem onSelect={() => repeatLast(e)} className="cursor-pointer gap-2.5 rounded-lg py-2">
                              <History className="size-4 text-muted-foreground" /> Same as last time
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem disabled={idx === 0} onSelect={() => move(e.key, -1)} className="cursor-pointer gap-2.5 rounded-lg py-2">
                            <ArrowUp className="size-4 text-muted-foreground" /> Move up
                          </DropdownMenuItem>
                          <DropdownMenuItem disabled={idx === entries.length - 1} onSelect={() => move(e.key, 1)} className="cursor-pointer gap-2.5 rounded-lg py-2">
                            <ArrowDown className="size-4 text-muted-foreground" /> Move down
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem variant="destructive" onSelect={() => setEntries((xs) => xs.filter((x) => x.key !== e.key))} className="cursor-pointer gap-2.5 rounded-lg py-2">
                            <Trash2 className="size-4" /> Remove
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    <SetTable entry={e} last={last} onField={(i, f, v) => setField(e.key, i, f, v)} onTick={(i) => tick(e, i)} onRemove={(i) => patch(e.key, (d) => ({ ...d, sets: d.sets.filter((_, j) => j !== i) }))} />

                    <ModalButton
                      variant="ghost"
                      className="mt-2 h-8 px-2 text-xs"
                      onClick={() => patch(e.key, (d) => ({ ...d, sets: [...d.sets, { ...EMPTY }] }))}
                    >
                      <Plus /> Add set
                    </ModalButton>

                    {e.exercise.status === "trying" && (
                      <div className="mt-3 border-t border-border pt-3">
                        <span className="mb-2 block text-xs text-muted-foreground">
                          How did it feel?{e.feel ? <span className="text-foreground"> {FEEL_LABEL[e.feel]}</span> : null}
                        </span>
                        <ToggleGroup
                          type="single"
                          value={e.feel ? String(e.feel) : ""}
                          onValueChange={(v) => patch(e.key, (d) => ({ ...d, feel: v ? Number(v) : null }))}
                          className="flex w-full gap-1.5"
                          spacing={2}
                          aria-label={`How ${e.exercise.name} felt`}
                        >
                          {[1, 2, 3, 4, 5].map((f) => (
                            <ToggleGroupItem
                              key={f}
                              value={String(f)}
                              title={FEEL_LABEL[f]}
                              className="h-8 flex-1 cursor-pointer rounded-md border border-border text-xs text-muted-foreground hover:bg-muted data-[state=on]:border-primary/60 data-[state=on]:bg-primary/12 data-[state=on]:text-foreground"
                            >
                              {FEEL_LABEL[f]}
                            </ToggleGroupItem>
                          ))}
                        </ToggleGroup>
                      </div>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
            )}

            <ModalButton variant="secondary" className="h-11 w-full border-dashed" disabled={!library.data} onClick={addExercises}>
              <Plus /> Add exercise
            </ModalButton>
            <FieldMessage error={show("exercises")} />
          </section>
        )}

        {details}
      </ModalBody>

      <ModalFooter cancel error={error || (touched && invalid ? "Check the highlighted fields." : null)}>
        <ModalButton accent={ACTIVITY_COLOR} onClick={save} loading={pending}>
          {pending ? "Saving…" : editing ? "Save changes" : "Save workout"}
        </ModalButton>
      </ModalFooter>
    </>
  );
}

/** Set rows for one exercise; the columns follow how it's measured */
function SetTable({
  entry,
  last,
  onField,
  onTick,
  onRemove,
}: {
  entry: EntryDraft;
  last: LastSets;
  onField: (i: number, field: keyof SetDraft, value: string) => void;
  onTick: (i: number) => void;
  onRemove: (i: number) => void;
}) {
  const m = entry.exercise.measure;
  const cols: { field: keyof SetDraft; label: string; decimal: boolean }[] =
    m === "weight_reps"
      ? [
          { field: "kg", label: "kg", decimal: true },
          { field: "reps", label: "Reps", decimal: false },
        ]
      : m === "reps"
        ? [
            { field: "reps", label: "Reps", decimal: false },
            { field: "kg", label: "+kg", decimal: true },
          ]
        : m === "time"
          ? [{ field: "secs", label: "Seconds", decimal: false }]
          : [
              { field: "km", label: "km", decimal: true },
              { field: "mins", label: "Minutes", decimal: true },
            ];
  const grid = cols.length === 2 ? "grid-cols-[1.75rem_1fr_1fr_2.25rem_1.75rem]" : "grid-cols-[1.75rem_1fr_2.25rem_1.75rem]";

  return (
    <div className={cn("mt-3 grid items-center gap-x-2 gap-y-1.5 text-xs text-muted-foreground", grid)}>
      <span className="text-center">Set</span>
      {cols.map((c) => (
        <span key={c.field}>{c.label}</span>
      ))}
      <span className="sr-only">Done</span>
      <span />
      {entry.sets.map((s, i) => {
        const hint = hintFor(entry, i, last);
        const done = filled(s, m);
        return (
          <div key={i} className="contents">
            <span className="text-center text-sm tabular-nums">{i + 1}</span>
            {cols.map((c) => (
              <Input
                key={c.field}
                type="number"
                inputMode={c.decimal ? "decimal" : "numeric"}
                min={0}
                step={c.decimal ? 0.25 : 1}
                aria-label={`Set ${i + 1} ${c.label}`}
                value={s[c.field]}
                placeholder={hint[c.field] || (c.field === "kg" ? "0" : "")}
                onChange={(ev) => onField(i, c.field, ev.target.value)}
                className={cn(SET_FIELD, done && "border-primary/50")}
              />
            ))}
            <button
              type="button"
              aria-label={done ? `Clear set ${i + 1}` : `Set ${i + 1} done`}
              aria-pressed={done}
              data-touch
              onClick={() => onTick(i)}
              className={cn(
                "grid size-9 cursor-pointer place-items-center rounded-lg border transition-colors",
                done ? "border-transparent bg-gradient-brand text-primary-foreground" : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Check className="size-4" strokeWidth={done ? 3 : 2} />
            </button>
            <ModalButton variant="ghost" icon className="size-7" aria-label={`Remove set ${i + 1}`} onClick={() => onRemove(i)}>
              <X />
            </ModalButton>
          </div>
        );
      })}
    </div>
  );
}
