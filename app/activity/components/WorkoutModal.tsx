"use client";

import { useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Dumbbell, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "@/lib/toast";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { DatePicker } from "@/components/ui/date-picker";
import { Switch } from "@/components/ui/switch";
import {
  FieldMessage,
  ModalBody,
  ModalButton,
  ModalField,
  ModalFooter,
  ModalHeader,
  fieldInvalid,
  modalField,
  modalTextarea,
} from "@/app/components/Modal";
import { keepScroll } from "@/lib/keepScroll";
import { useModal } from "@/providers/Modalprovider";
import {
  ACTIVITY_COLOR,
  ACTIVITY_META,
  ALL_INTENSITIES,
  CARDIO_META,
  CARDIO_TYPES,
  COMMON_EXERCISES,
  DISTANCE_TYPES,
  INTENSITY_META,
  LOG_TYPES,
} from "@/constants/fitness";
import { today } from "@/lib/mics/date";
import { cn } from "@/lib/utils";
import { saveWorkout } from "@/app/activity/actions/main";
import type { Activity, ActivityType, CardioType, IntensityLevel, WorkoutSet, WorkoutTemplate } from "@/types/fitness";

type Last = Record<string, Pick<WorkoutSet, "reps" | "weightKg">[]>;
type SetDraft = { reps: string; weightKg: string };
type ExerciseDraft = { key: number; name: string; sets: SetDraft[] };

type Props = {
  onOpenChange: (open: boolean) => void;
  /** Pre-selected date (from the week strip) */
  date?: string;
  /** Start from a program day */
  template?: WorkoutTemplate;
  /** Edit this session instead of creating one */
  activity?: Activity;
  last?: Last;
  known?: string[];
};

const SET_FIELD = `${modalField} h-9 px-2.5 text-center tabular-nums`;
const SECTION = "space-y-4";
const SECTION_TITLE = "text-sm font-medium text-foreground";
let nextKey = 0;

// Sets for an exercise: from the template, weights from last time
function draftFor(name: string, last: Last, count = 3, reps?: number): ExerciseDraft {
  const prev = last[name] ?? [];
  return {
    key: nextKey++,
    name,
    sets: Array.from({ length: count }, (_, i) => {
      const p = prev[i] ?? prev[prev.length - 1];
      return { reps: String(reps ?? p?.reps ?? 8), weightKg: p ? String(p.weightKg) : "" };
    }),
  };
}

// Logged sets -> one draft per exercise, in logged order (edit mode)
function draftsFromActivity(a: Activity): ExerciseDraft[] {
  const groups = new Map<string, SetDraft[]>();
  for (const s of a.sets) {
    const list = groups.get(s.exercise) ?? [];
    list.push({ reps: String(s.reps), weightKg: String(s.weightKg) });
    groups.set(s.exercise, list);
  }
  return [...groups].map(([name, sets]) => ({ key: nextKey++, name, sets }));
}

// "80×8, 80×8, 77.5×8"
const summary = (sets: Last[string]) => sets.map((s) => `${s.weightKg}×${s.reps}`).join(", ");

/** Drawer content: add or edit a session of any type. Stays open (with your input) until the save is confirmed. */
export function WorkoutModal({ onOpenChange, date: initialDate, template, activity, last = {}, known = [] }: Props) {
  const { setDismissLocked } = useModal();
  const editing = !!activity;
  const gymCardio = activity?.type === "Gym" && activity.cardioType;

  const [type, setType] = useState<ActivityType>(activity?.type ?? "Gym");
  const [date, setDate] = useState(activity?.date ?? initialDate ?? today());
  const [name, setName] = useState(activity?.workoutName ?? template?.name ?? "");
  const [duration, setDuration] = useState(String(activity?.durationMins ?? 60));
  const [intensity, setIntensity] = useState<IntensityLevel>(activity?.intensity ?? 3);
  const [notes, setNotes] = useState(activity?.notes ?? "");
  const [distance, setDistance] = useState(activity && activity.type !== "Gym" && activity.distanceKm ? String(activity.distanceKm) : "");
  const [exercises, setExercises] = useState<ExerciseDraft[]>(() =>
    activity
      ? activity.sets.length
        ? draftsFromActivity(activity)
        : []
      : template
        ? template.exercises.map((e) => draftFor(e.name, last, e.sets, e.reps))
        : [draftFor("", last)],
  );
  const [cardioOn, setCardioOn] = useState(!!gymCardio);
  const [cardioType, setCardioType] = useState<CardioType>(activity?.cardioType ?? "Running");
  const [cardioMins, setCardioMins] = useState(String(activity?.cardioMins ?? 15));
  const [cardioKm, setCardioKm] = useState(gymCardio && activity?.distanceKm ? String(activity.distanceKm) : "");

  const [touched, setTouched] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const isGym = type === "Gym";
  const hasDistance = DISTANCE_TYPES.includes(type);
  const suggestions = [...new Set([...known, ...COMMON_EXERCISES])];

  // Inline validation (the server checks the same rules)
  const filled = exercises.filter((e) => e.name.trim() && e.sets.some((s) => Number(s.reps) > 0));
  const errors = {
    date: date > today() ? "Pick today or an earlier day." : null,
    duration: Number(duration) > 0 && Number(duration) <= 600 ? null : "Enter minutes between 1 and 600.",
    exercises: isGym && !filled.length && !(cardioOn && Number(cardioMins) > 0) ? "Add an exercise with at least one set, or a cardio block." : null,
    distance: hasDistance && distance && !(Number(distance) > 0 && Number(distance) <= 1000) ? "Enter a distance between 0 and 1000 km." : null,
    cardioMins: isGym && cardioOn && !(Number(cardioMins) > 0) ? "Enter cardio minutes." : null,
  };
  const invalid = Object.values(errors).some(Boolean);
  const show = (key: keyof typeof errors) => (touched ? errors[key] : null);

  const patch = (key: number, fn: (e: ExerciseDraft) => ExerciseDraft) => setExercises((xs) => xs.map((e) => (e.key === key ? fn(e) : e)));
  const setField = (key: number, i: number, field: keyof SetDraft, value: string) =>
    patch(key, (e) => ({ ...e, sets: e.sets.map((s, j) => (j === i ? { ...s, [field]: value } : s)) }));

  function save() {
    setTouched(true);
    if (invalid || pending) return; // pending: no double submits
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
            exercises: isGym
              ? exercises.map((e) => ({ name: e.name, sets: e.sets.map((s) => ({ reps: Number(s.reps), weightKg: Number(s.weightKg) || 0 })) }))
              : [],
            cardio: isGym && cardioOn ? { type: cardioType, mins: Number(cardioMins), distanceKm: cardioKm ? Number(cardioKm) : null } : null,
          }),
        );
        if (res.error) {
          setError(res.error); // stays open, input kept
          return;
        }
        // Saved: the refreshed page (history, week, overview) arrives with the response
        onOpenChange(false);
        toast.success(editing ? "Workout updated" : "Workout saved", { description: name || type });
      } catch {
        setError("Couldn't reach the server. Your workout is still here, so try again.");
      } finally {
        setDismissLocked(false);
      }
    });
  }

  return (
    <>
      <ModalHeader
        icon={editing ? <Pencil /> : <Dumbbell />}
        color={ACTIVITY_COLOR}
        title={editing ? "Edit workout" : template ? template.name : "Add workout"}
        subtitle={isGym ? "Exercises, sets and weight. Last time's numbers are pre-filled." : "Type, time and how it felt."}
      />

      <ModalBody className="space-y-7">
        {/* Basics */}
        <section className={SECTION} aria-labelledby="w-basics">
          <h3 id="w-basics" className={SECTION_TITLE}>
            Basics
          </h3>
          <div>
            <span className="mb-2 block text-sm text-muted-foreground">Activity</span>
            <ToggleGroup
              type="single"
              value={type}
              onValueChange={(v) => v && setType(v as ActivityType)}
              className="grid w-full grid-cols-4 gap-2 sm:grid-cols-7"
              spacing={2}
              aria-label="Activity type"
            >
              {LOG_TYPES.map((t) => (
                <ToggleGroupItem
                  key={t}
                  value={t}
                  className="flex h-16 w-full cursor-pointer flex-col gap-1 rounded-lg border border-border px-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground data-[state=on]:border-primary/60 data-[state=on]:bg-primary/12 data-[state=on]:text-foreground"
                >
                  <span className="text-lg leading-none" aria-hidden>
                    {ACTIVITY_META[t].icon}
                  </span>
                  <span className="w-full truncate">{t}</span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <ModalField label="Date" error={show("date")}>
              <DatePicker value={date} max={today()} onChange={setDate} aria-label="Date" />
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

          <ModalField label={<>Title <span className="text-muted-foreground/75">(optional)</span></>} htmlFor="w-name">
            <Input
              id="w-name"
              value={name}
              maxLength={40}
              onChange={(e) => setName(e.target.value)}
              placeholder={isGym ? "Push day" : `Morning ${type.toLowerCase()}`}
              className={modalField}
            />
          </ModalField>
        </section>

        {/* Type-specific details */}
        <AnimatePresence mode="wait" initial={false}>
          {isGym ? (
            <motion.section key="gym" className={SECTION} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} aria-labelledby="w-ex">
              <h3 id="w-ex" className={SECTION_TITLE}>
                Exercises
              </h3>
              <datalist id="exercise-names">
                {suggestions.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
              <div className="space-y-3">
                {exercises.map((ex) => (
                  <div key={ex.key} className="rounded-lg border border-border bg-muted/40 p-3 sm:p-4">
                    <div className="flex items-center gap-2">
                      <Input
                        list="exercise-names"
                        value={ex.name}
                        onChange={(e) => patch(ex.key, (d) => ({ ...d, name: e.target.value }))}
                        placeholder="Exercise, e.g. Bench press"
                        aria-label="Exercise name"
                        className={`${modalField} flex-1 font-medium`}
                      />
                      <ModalButton variant="danger" icon aria-label="Remove exercise" onClick={() => setExercises((xs) => xs.filter((e) => e.key !== ex.key))}>
                        <Trash2 />
                      </ModalButton>
                    </div>
                    {last[ex.name] && <p className="mt-2 text-xs text-muted-foreground">Last time: {summary(last[ex.name])}</p>}

                    <div className="mt-3 grid grid-cols-[2rem_1fr_1fr_2rem] items-center gap-2 text-xs text-muted-foreground">
                      <span className="text-center">Set</span>
                      <span>Reps</span>
                      <span>kg</span>
                      <span />
                      {ex.sets.map((s, i) => (
                        <div key={i} className="contents">
                          <span className="text-center text-sm tabular-nums">{i + 1}</span>
                          <Input type="number" inputMode="numeric" min={1} aria-label={`Set ${i + 1} reps`} value={s.reps} onChange={(e) => setField(ex.key, i, "reps", e.target.value)} className={SET_FIELD} />
                          <Input type="number" inputMode="decimal" min={0} step={0.5} aria-label={`Set ${i + 1} weight`} value={s.weightKg} onChange={(e) => setField(ex.key, i, "weightKg", e.target.value)} placeholder="0" className={SET_FIELD} />
                          <ModalButton variant="ghost" icon className="size-8" aria-label={`Remove set ${i + 1}`} onClick={() => patch(ex.key, (d) => ({ ...d, sets: d.sets.filter((_, j) => j !== i) }))}>
                            <X />
                          </ModalButton>
                        </div>
                      ))}
                    </div>
                    <ModalButton
                      variant="ghost"
                      className="mt-2 h-8 px-2 text-xs"
                      onClick={() => patch(ex.key, (d) => ({ ...d, sets: [...d.sets, { ...(d.sets.at(-1) ?? { reps: "8", weightKg: "" }) }] }))}
                    >
                      <Plus /> Add set
                    </ModalButton>
                  </div>
                ))}
                <ModalButton variant="secondary" className="h-10 w-full border-dashed" onClick={() => setExercises((xs) => [...xs, draftFor("", last)])}>
                  <Plus /> Add exercise
                </ModalButton>
                <FieldMessage error={show("exercises")} />
              </div>

              {/* Optional cardio block */}
              <div className="rounded-lg border border-border p-3 sm:p-4">
                <label className="flex w-full cursor-pointer items-center justify-between gap-3 text-sm">
                  <span>
                    <span className="block font-medium text-foreground">Cardio</span>
                    <span className="block text-xs text-muted-foreground">{cardioOn ? "Included in this session" : "Add a cardio block"}</span>
                  </span>
                  <Switch checked={cardioOn} onCheckedChange={setCardioOn} aria-label="Include cardio" />
                </label>
                {cardioOn && (
                  <div className="mt-4 space-y-3">
                    <ToggleGroup type="single" value={cardioType} onValueChange={(v) => v && setCardioType(v as CardioType)} className="grid w-full grid-cols-5 gap-2" spacing={2} aria-label="Cardio type">
                      {CARDIO_TYPES.map((t) => (
                        <ToggleGroupItem
                          key={t}
                          value={t}
                          title={t}
                          className="flex h-14 w-full cursor-pointer flex-col gap-0.5 rounded-lg border border-border text-2xs text-muted-foreground hover:bg-muted data-[state=on]:border-primary/60 data-[state=on]:bg-primary/12 data-[state=on]:text-foreground"
                        >
                          <span className="text-base" aria-hidden>
                            {CARDIO_META[t].icon}
                          </span>
                          {t}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                    <div className="grid grid-cols-2 gap-3">
                      <ModalField label="Minutes" htmlFor="w-cmins" error={show("cardioMins")}>
                        <Input id="w-cmins" type="number" min={1} value={cardioMins} onChange={(e) => setCardioMins(e.target.value)} className={cn(modalField, show("cardioMins") && fieldInvalid)} />
                      </ModalField>
                      <ModalField label={<>Distance <span className="text-muted-foreground/75">(km, optional)</span></>} htmlFor="w-ckm">
                        <Input id="w-ckm" type="number" min={0} step={0.1} value={cardioKm} onChange={(e) => setCardioKm(e.target.value)} className={modalField} />
                      </ModalField>
                    </div>
                  </div>
                )}
              </div>
            </motion.section>
          ) : hasDistance ? (
            <motion.section key="distance" className={SECTION} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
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
            </motion.section>
          ) : null}
        </AnimatePresence>

        {/* How it went */}
        <section className={SECTION} aria-labelledby="w-details">
          <h3 id="w-details" className={SECTION_TITLE}>
            Details
          </h3>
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
          <ModalField label={<>Notes <span className="text-muted-foreground/75">(optional)</span></>} htmlFor="w-notes">
            <Textarea
              id="w-notes"
              value={notes}
              maxLength={1000}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="How did it feel? Form cues, pain, PR attempts…"
              rows={3}
              className={modalTextarea}
            />
          </ModalField>
        </section>
      </ModalBody>

      <ModalFooter cancel error={error || (touched && invalid ? "Check the highlighted fields." : null)}>
        <ModalButton accent={ACTIVITY_COLOR} onClick={save} loading={pending}>
          {pending ? "Saving…" : editing ? "Save changes" : "Save workout"}
        </ModalButton>
      </ModalFooter>
    </>
  );
}
