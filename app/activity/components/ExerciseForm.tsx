"use client";

import { useState, useTransition } from "react";
import { Dumbbell, FlaskConical, Pencil, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ModalBody, ModalButton, ModalField, ModalFooter, ModalHeader, fieldInvalid, modalField, modalTextarea, useAutoFocus } from "@/app/components/Modal";
import { keepScroll } from "@/lib/keepScroll";
import { cn } from "@/lib/utils";
import { useModal } from "@/providers/Modalprovider";
import { ACTIVITY_COLOR, EQUIPMENT_SUGGESTIONS, MEASURES, MUSCLE_SUGGESTIONS } from "@/constants/fitness";
import { removeExercise, saveExercise } from "@/app/activity/actions/main";
import type { Exercise, ExerciseStatus, Measure } from "@/types/fitness";

type Props = {
  onOpenChange: (open: boolean) => void;
  /** Edit this exercise */
  exercise?: Exercise;
  /** Prefilled name (from "Create …" in the picker) */
  name?: string;
  /** Start as "trying" (from the Try out tab) */
  status?: ExerciseStatus;
  /** Called with the saved exercise (the picker adds it to the workout) */
  onSaved?: (exercise: Exercise) => void;
};

const OPTION =
  "flex h-auto w-full cursor-pointer flex-col items-start gap-0.5 rounded-lg border border-border px-3 py-2.5 text-left hover:bg-muted data-[state=on]:border-primary/60 data-[state=on]:bg-primary/12";

/** Drawer: create or edit an exercise in your library */
export function ExerciseForm({ onOpenChange, exercise, name: initialName, status: initialStatus, onSaved }: Props) {
  const { open, setDismissLocked } = useModal();
  const autoFocus = useAutoFocus();
  const editing = !!exercise;

  const [name, setName] = useState(exercise?.name ?? initialName ?? "");
  const [muscle, setMuscle] = useState(exercise?.muscle ?? "");
  const [measure, setMeasure] = useState<Measure>(exercise?.measure ?? "weight_reps");
  const [equipment, setEquipment] = useState(exercise?.equipment ?? "");
  const [notes, setNotes] = useState(exercise?.notes ?? "");
  const [trying, setTrying] = useState((exercise?.status ?? initialStatus) === "trying");
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const nameError = name.trim() ? null : "Name the exercise.";

  // Run a server call; close when it worked, keep the input when it didn't
  function run(fn: () => Promise<{ error?: string; exercise?: Exercise }>) {
    if (pending) return;
    setError("");
    setDismissLocked(true);
    startTransition(async () => {
      try {
        const res = await keepScroll(fn);
        if (res.error) return setError(res.error);
        if (res.exercise) onSaved?.(res.exercise);
        onOpenChange(false);
      } catch {
        setError("Couldn't reach the server. Your input is still here, so try again.");
      } finally {
        setDismissLocked(false);
      }
    });
  }

  function save() {
    setTouched(true);
    if (nameError) return;
    const status: ExerciseStatus = exercise?.status === "archived" ? "archived" : trying ? "trying" : "active";
    run(() => saveExercise(exercise?.id ?? null, { name, muscle, measure, equipment, notes, status }));
  }

  function remove() {
    if (!exercise) return;
    open("confirm", {
      title: "Remove exercise?",
      description: `If you've logged ${exercise.name}, it's archived instead so your history and records stay. Otherwise it's deleted.`,
      confirmLabel: "Remove",
      onConfirm: () => run(() => removeExercise(exercise.id)),
    });
  }

  return (
    <>
      <ModalHeader
        icon={editing ? <Pencil /> : trying ? <FlaskConical /> : <Dumbbell />}
        color={ACTIVITY_COLOR}
        title={editing ? "Edit exercise" : trying ? "Try a new exercise" : "New exercise"}
        subtitle={editing ? "Changes show everywhere it was logged." : "Add it once, then pick it in any workout."}
      />

      <ModalBody className="space-y-6">
        <ModalField label="Name" htmlFor="x-name" error={touched ? nameError : null}>
          <Input
            id="x-name"
            value={name}
            maxLength={60}
            autoFocus={autoFocus}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && save()}
            placeholder="e.g. Incline dumbbell press"
            aria-invalid={touched && !!nameError}
            className={cn(modalField, touched && nameError && fieldInvalid)}
          />
        </ModalField>

        <div>
          <span className="mb-2 block text-sm text-muted-foreground">How it&apos;s measured</span>
          <ToggleGroup type="single" value={measure} onValueChange={(v) => v && setMeasure(v as Measure)} className="grid w-full grid-cols-2 gap-2" spacing={2} aria-label="How it's measured">
            {MEASURES.map((m) => (
              <ToggleGroupItem key={m.id} value={m.id} className={OPTION}>
                <span className="text-sm font-medium text-foreground">{m.label}</span>
                <span className="text-xs font-normal text-muted-foreground">{m.hint}</span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <ModalField label={<>Muscle group <span className="text-muted-foreground/75">(optional)</span></>} htmlFor="x-muscle">
            <Input id="x-muscle" list="x-muscles" value={muscle} maxLength={30} onChange={(e) => setMuscle(e.target.value)} placeholder="e.g. Chest" className={modalField} />
            <datalist id="x-muscles">
              {MUSCLE_SUGGESTIONS.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </ModalField>
          <ModalField label={<>Equipment <span className="text-muted-foreground/75">(optional)</span></>} htmlFor="x-equipment">
            <Input id="x-equipment" list="x-equipments" value={equipment} maxLength={40} onChange={(e) => setEquipment(e.target.value)} placeholder="e.g. Dumbbell" className={modalField} />
            <datalist id="x-equipments">
              {EQUIPMENT_SUGGESTIONS.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </ModalField>
        </div>

        <ModalField label={<>Notes <span className="text-muted-foreground/75">(optional)</span></>} htmlFor="x-notes">
          <Textarea
            id="x-notes"
            value={notes}
            maxLength={2000}
            rows={3}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Form cues, seat height, grip…"
            className={modalTextarea}
          />
        </ModalField>

        {exercise?.status !== "archived" && (
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-border p-3 text-sm sm:p-4">
            <span>
              <span className="block font-medium text-foreground">Trying it out</span>
              <span className="block text-xs text-muted-foreground">
                {trying ? "Shows in Try out until you adopt or drop it." : "Turn on to test it before adding it to your routine."}
              </span>
            </span>
            <Switch checked={trying} onCheckedChange={setTrying} aria-label="Trying it out" />
          </label>
        )}
      </ModalBody>

      <ModalFooter
        cancel
        error={error}
        start={
          editing && (
            <ModalButton variant="danger" icon aria-label="Remove exercise" disabled={pending} onClick={remove}>
              <Trash2 />
            </ModalButton>
          )
        }
      >
        <ModalButton accent={ACTIVITY_COLOR} onClick={save} loading={pending}>
          {pending ? "Saving…" : editing ? "Save changes" : "Add exercise"}
        </ModalButton>
      </ModalFooter>
    </>
  );
}
