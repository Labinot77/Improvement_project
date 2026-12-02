"use client";

import { useState, useTransition } from "react";
import { Dumbbell, Plus, Trash2, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  ModalBody,
  ModalButton,
  ModalFooter,
  ModalHeader,
  modalField,
  modalLabel,
  modalTextarea,
} from "@/app/components/Modal";
import { keepScroll } from "@/lib/keepScroll";
import { useModal } from "@/providers/Modalprovider";
import {
  ACTIVITY_COLOR,
  ALL_INTENSITIES,
  CARDIO_META,
  CARDIO_TYPES,
  COMMON_EXERCISES,
  INTENSITY_META,
} from "@/constants/fitness";
import { today } from "@/lib/mics/date";
import { logWorkout } from "@/app/activity/actions/main";
import type { CardioType, IntensityLevel, WorkoutSet, WorkoutTemplate } from "@/types/fitness";
import { tint } from "@/lib/color";
import { toast } from "sonner";
import { DatePicker } from "@/components/ui/date-picker";
import { Switch } from "@/components/ui/switch";

type Last = Record<string, Pick<WorkoutSet, "reps" | "weightKg">[]>;
type SetDraft = { reps: string; weightKg: string };
type ExerciseDraft = { key: number; name: string; sets: SetDraft[] };

type Props = {
  onOpenChange: (open: boolean) => void;
  date?: string;
  template?: WorkoutTemplate;
  last?: Last;
  known?: string[];
};

const FIELD = `${modalField} h-10 px-3`; // compact for the set rows
const LABEL = modalLabel;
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

// "80×8, 80×8, 77.5×8"
const summary = (sets: Last[string]) => sets.map((s) => `${s.weightKg}×${s.reps}`).join(", ");

// Modal: log a gym session (lifts + optional cardio)
export function WorkoutModal({ onOpenChange, date: initialDate, template, last = {}, known = [] }: Props) {
  const { setDismissLocked } = useModal();
  const [date, setDate] = useState(initialDate ?? today());
  const [name, setName] = useState(template?.name ?? "");
  const [exercises, setExercises] = useState<ExerciseDraft[]>(() =>
    template ? template.exercises.map((e) => draftFor(e.name, last, e.sets, e.reps)) : [draftFor("", last)],
  );
  const [cardioOn, setCardioOn] = useState(false);
  const [cardioType, setCardioType] = useState<CardioType>("Running");
  const [cardioMins, setCardioMins] = useState("15");
  const [distance, setDistance] = useState("");
  const [duration, setDuration] = useState("60");
  const [intensity, setIntensity] = useState<IntensityLevel>(3);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const suggestions = [...new Set([...known, ...COMMON_EXERCISES])];

  // Update one exercise
  const patch = (key: number, fn: (e: ExerciseDraft) => ExerciseDraft) =>
    setExercises((xs) => xs.map((e) => (e.key === key ? fn(e) : e)));

  // Update one set field
  const setField = (key: number, i: number, field: keyof SetDraft, value: string) =>
    patch(key, (e) => ({ ...e, sets: e.sets.map((s, j) => (j === i ? { ...s, [field]: value } : s)) }));

  // Send to the server, close on success
  function save() {
    setDismissLocked(true);
    startTransition(async () => {
      try {
        const res = await keepScroll(() => logWorkout({
          date,
          workoutName: name,
          durationMins: Number(duration),
          intensity,
          notes,
          exercises: exercises.map((e) => ({
            name: e.name,
            sets: e.sets.map((s) => ({ reps: Number(s.reps), weightKg: Number(s.weightKg) })),
          })),
          cardio: cardioOn ? { type: cardioType, mins: Number(cardioMins), distanceKm: distance ? Number(distance) : null } : null,
        }));
        if (res.error) return setError(res.error);
        onOpenChange(false);
        toast.success("Workout logged", { description: name || undefined });
      } catch {
        setError("Couldn't save the workout. Try again.");
      } finally {
        setDismissLocked(false);
      }
    });
  }

  return (
    <>
      <ModalHeader
        icon={<Dumbbell />}
        color={ACTIVITY_COLOR}
        title={template ? template.name : "Log workout"}
        subtitle="Sets, reps and weight. Last time's numbers are pre-filled."
      />

      <ModalBody className="space-y-6">
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className={LABEL}>Workout</span>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Push day" className={modalField} />
          </label>
          <label>
            <span className={LABEL}>Date</span>
            <DatePicker value={date} max={today()} onChange={setDate} aria-label="Date" />
          </label>
        </div>

        {/* Exercises */}
        <datalist id="exercise-names">
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        <div className="space-y-3">
          {exercises.map((ex) => (
            <div key={ex.key} className="rounded-xl border border-border bg-foreground/[0.02] p-3 sm:p-4">
              <div className="flex items-center gap-2">
                <Input
                  list="exercise-names"
                  value={ex.name}
                  onChange={(e) => patch(ex.key, (d) => ({ ...d, name: e.target.value }))}
                  placeholder="Exercise"
                  className={`${FIELD} flex-1 font-medium`}
                />
                <button
                  type="button"
                  aria-label="Remove exercise"
                  onClick={() => setExercises((xs) => xs.filter((e) => e.key !== ex.key))}
                  className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground/75 hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
              {last[ex.name] && <p className="mt-2 text-xs text-muted-foreground">Last time: {summary(last[ex.name])}</p>}

              <div className="mt-3 grid grid-cols-[2rem_1fr_1fr_2rem] items-center gap-2 text-xs text-muted-foreground">
                <span>Set</span>
                <span>Reps</span>
                <span>kg</span>
                <span />
                {ex.sets.map((s, i) => (
                  <div key={i} className="contents">
                    <span className="text-center text-sm tabular-nums text-muted-foreground">{i + 1}</span>
                    <Input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      value={s.reps}
                      onChange={(e) => setField(ex.key, i, "reps", e.target.value)}
                      className={FIELD}
                    />
                    <Input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step={0.5}
                      value={s.weightKg}
                      onChange={(e) => setField(ex.key, i, "weightKg", e.target.value)}
                      placeholder="0"
                      className={FIELD}
                    />
                    <button
                      type="button"
                      aria-label="Remove set"
                      onClick={() => patch(ex.key, (d) => ({ ...d, sets: d.sets.filter((_, j) => j !== i) }))}
                      className="grid size-8 place-items-center rounded-full text-muted-foreground/75 hover:text-foreground/80"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  patch(ex.key, (d) => ({ ...d, sets: [...d.sets, { ...(d.sets.at(-1) ?? { reps: "8", weightKg: "" }) }] }))
                }
                className="mt-3 text-sm text-muted-foreground hover:text-foreground"
              >
                + Add set
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setExercises((xs) => [...xs, draftFor("", last)])}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border text-sm text-muted-foreground transition hover:border-border hover:text-foreground"
          >
            <Plus className="size-4" /> Add exercise
          </button>
        </div>

        {/* Cardio */}
        <div className="rounded-xl border border-border p-3 sm:p-4">
          <label className="flex w-full cursor-pointer items-center justify-between gap-3 text-sm">
            <span>
              <span className="block font-medium text-foreground">Cardio</span>
              <span className="block text-xs text-muted-foreground">{cardioOn ? "Included in this session" : "Add a cardio block"}</span>
            </span>
            <Switch checked={cardioOn} onCheckedChange={setCardioOn} aria-label="Include cardio" />
          </label>
          {cardioOn && (
            <div className="mt-4 space-y-3">
              <ToggleGroup
                type="single"
                value={cardioType}
                onValueChange={(v) => v && setCardioType(v as CardioType)}
                className="grid w-full grid-cols-5 gap-2"
                spacing={2}
              >
                {CARDIO_TYPES.map((t) => (
                  <ToggleGroupItem
                    key={t}
                    value={t}
                    title={t}
                    className="flex h-14 w-full flex-col gap-0.5 rounded-xl border border-border text-[10px] text-muted-foreground data-[state=on]:border-transparent data-[state=on]:text-foreground"
                    style={cardioType === t ? { background: tint(CARDIO_META[t].color, 15) } : undefined}
                  >
                    <span className="text-lg">{CARDIO_META[t].icon}</span>
                    {t}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              <div className="grid grid-cols-2 gap-3">
                <label>
                  <span className={LABEL}>Minutes</span>
                  <Input type="number" min={1} value={cardioMins} onChange={(e) => setCardioMins(e.target.value)} className={FIELD} />
                </label>
                <label>
                  <span className={LABEL}>Distance (km, optional)</span>
                  <Input type="number" min={0} step={0.1} value={distance} onChange={(e) => setDistance(e.target.value)} className={FIELD} />
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Session */}
        <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
          <label>
            <span className={LABEL}>Total minutes</span>
            <Input type="number" min={1} value={duration} onChange={(e) => setDuration(e.target.value)} className={FIELD} />
          </label>
          <div>
            <span className={LABEL}>
              Effort · <span style={{ color: INTENSITY_META[intensity].color }}>{INTENSITY_META[intensity].label}</span>
            </span>
            <ToggleGroup
              type="single"
              value={String(intensity)}
              onValueChange={(v) => v && setIntensity(Number(v) as IntensityLevel)}
              className="flex w-full gap-2"
              spacing={2}
            >
              {ALL_INTENSITIES.map((lvl) => (
                <ToggleGroupItem
                  key={lvl}
                  value={String(lvl)}
                  className="h-10 flex-1 rounded-xl border border-border text-muted-foreground data-[state=on]:border-transparent data-[state=on]:text-foreground"
                  style={intensity === lvl ? { background: tint(INTENSITY_META[lvl].color, 18) } : undefined}
                >
                  {lvl}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        </div>

        <label className="block">
          <span className={LABEL}>
            Notes <span className="text-muted-foreground/75">(optional)</span>
          </span>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="How did it feel? Form cues, pain, PR attempts…"
            rows={2}
            className={modalTextarea}
          />
        </label>
      </ModalBody>

      <ModalFooter cancel error={error}>
        <ModalButton accent={ACTIVITY_COLOR} onClick={save} disabled={pending}>
          {pending ? "Saving…" : "Finish workout"}
        </ModalButton>
      </ModalFooter>
    </>
  );
}
