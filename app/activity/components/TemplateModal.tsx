"use client";

import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, ListOrdered, Plus, Trash2, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ModalBody, ModalButton, ModalField, ModalFooter, ModalHeader, FieldMessage, fieldInvalid, modalField, useAutoFocus } from "@/app/components/Modal";
import { keepScroll } from "@/lib/keepScroll";
import { cn } from "@/lib/utils";
import { useModal } from "@/providers/Modalprovider";
import { ACTIVITY_COLOR, MEASURE_LABEL } from "@/constants/fitness";
import { removeTemplate, saveTemplate } from "@/app/activity/actions/main";
import type { Measure, WorkoutTemplate } from "@/types/fitness";
import { useLibrary } from "./useLibrary";
import { TryingBadge } from "./ui";

type Row = { key: number; id: string; name: string; measure: Measure; trying: boolean; sets: string; target: string };
type Props = { onOpenChange: (open: boolean) => void; template?: WorkoutTemplate };

const FIELD = `${modalField} h-9 px-2 text-center tabular-nums`;
let nextKey = 0;

// Reps target, or seconds for timed exercises (distance + time has no target)
const targetLabel = (m: Measure) => (m === "time" ? "Seconds" : m === "distance_time" ? null : "Reps");

/** Drawer: create or edit a template (a workout you repeat) from exercises in your library */
export function TemplateModal({ onOpenChange, template }: Props) {
  const { open, setDismissLocked } = useModal();
  const autoFocus = useAutoFocus();
  const library = useLibrary();
  const [name, setName] = useState(template?.name ?? "");
  const [rows, setRows] = useState<Row[]>(() =>
    (template?.exercises ?? []).map((e) => ({
      key: nextKey++,
      id: e.exerciseId,
      name: e.name,
      measure: e.measure,
      trying: e.status === "trying",
      sets: String(e.sets),
      target: String((e.measure === "time" ? e.secs : e.reps) ?? ""),
    })),
  );
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const errors = { name: name.trim() ? null : "Name the template.", rows: rows.length ? null : "Add at least one exercise." };

  const patch = (key: number, field: "sets" | "target", value: string) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  const move = (i: number, by: -1 | 1) =>
    setRows((rs) => {
      const j = i + by;
      if (j < 0 || j >= rs.length) return rs;
      const next = [...rs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  function addExercises() {
    if (!library.data) return;
    open("exercise_picker", {
      exercises: library.data.exercises,
      exclude: rows.map((r) => r.id),
      onPick: (xs) => {
        xs.forEach(library.add);
        setRows((rs) => [
          ...rs,
          ...xs.map((x) => ({ key: nextKey++, id: x.id, name: x.name, measure: x.measure, trying: x.status === "trying", sets: "3", target: x.measure === "time" ? "30" : x.measure === "distance_time" ? "" : "8" })),
        ]);
      },
    });
  }

  // Run a server call, close on success
  function run(fn: () => Promise<{ error?: string }>) {
    setError("");
    setDismissLocked(true);
    startTransition(async () => {
      try {
        const res = await keepScroll(fn);
        if (res.error) return setError(res.error);
        onOpenChange(false);
      } catch {
        setError("Couldn't reach the server. Try again.");
      } finally {
        setDismissLocked(false);
      }
    });
  }

  function save() {
    setTouched(true);
    if (errors.name || errors.rows || pending) return;
    run(() =>
      saveTemplate(template?.id ?? null, {
        name,
        exercises: rows.map((r) => ({
          exerciseId: r.id,
          sets: Number(r.sets) || 3,
          reps: r.measure === "weight_reps" || r.measure === "reps" ? Number(r.target) || null : null,
          secs: r.measure === "time" ? Number(r.target) || null : null,
        })),
      }),
    );
  }

  function remove() {
    if (!template) return;
    open("confirm", {
      title: "Delete template?",
      description: `${template.name} will be removed. Workouts you logged from it stay.`,
      confirmLabel: "Delete",
      onConfirm: () => run(() => removeTemplate(template.id)),
    });
  }

  return (
    <>
      <ModalHeader icon={<ListOrdered />} color={ACTIVITY_COLOR} title={template ? "Edit template" : "New template"} subtitle="A workout you repeat, like Push, Pull or Legs. Templates rotate in order." />

      <ModalBody className="space-y-6">
        <ModalField label="Name" htmlFor="t-name" error={touched ? errors.name : null}>
          <Input
            id="t-name"
            value={name}
            maxLength={40}
            autoFocus={autoFocus && !template}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Push day"
            aria-invalid={touched && !!errors.name}
            className={cn(modalField, touched && errors.name && fieldInvalid)}
          />
        </ModalField>

        <section className="space-y-2" aria-labelledby="t-ex">
          <h3 id="t-ex" className="text-sm font-medium">
            Exercises
          </h3>
          {rows.length > 0 && (
            <ul className="space-y-2">
              {rows.map((r, i) => {
                const label = targetLabel(r.measure);
                return (
                  <li key={r.key} className="rounded-lg border border-border bg-muted/40 p-3">
                    <div className="flex items-center gap-1">
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 text-sm font-medium">
                          <span className="truncate">{r.name}</span>
                          {r.trying && <TryingBadge />}
                        </span>
                        <span className="block text-xs text-muted-foreground">{MEASURE_LABEL[r.measure]}</span>
                      </span>
                      <ModalButton variant="ghost" icon className="size-8" aria-label={`Move ${r.name} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                        <ArrowUp />
                      </ModalButton>
                      <ModalButton variant="ghost" icon className="size-8" aria-label={`Move ${r.name} down`} disabled={i === rows.length - 1} onClick={() => move(i, 1)}>
                        <ArrowDown />
                      </ModalButton>
                      <ModalButton variant="ghost" icon className="size-8" aria-label={`Remove ${r.name}`} onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}>
                        <X />
                      </ModalButton>
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                      <label className="flex items-center gap-2">
                        Sets
                        <Input type="number" inputMode="numeric" min={1} max={20} value={r.sets} onChange={(e) => patch(r.key, "sets", e.target.value)} className={cn(FIELD, "w-16")} />
                      </label>
                      {label && (
                        <label className="flex items-center gap-2">
                          × {label}
                          <Input type="number" inputMode="numeric" min={1} value={r.target} onChange={(e) => patch(r.key, "target", e.target.value)} className={cn(FIELD, "w-20")} />
                        </label>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {library.error && <p className="text-sm text-destructive">{library.error}</p>}
          <ModalButton variant="secondary" className="h-11 w-full border-dashed" disabled={!library.data} onClick={addExercises}>
            <Plus /> Add exercise
          </ModalButton>
          <FieldMessage error={touched ? errors.rows : null} />
        </section>
      </ModalBody>

      <ModalFooter
        cancel
        error={error}
        start={
          template && (
            <ModalButton variant="danger" icon aria-label="Delete template" disabled={pending} onClick={remove}>
              <Trash2 />
            </ModalButton>
          )
        }
      >
        <ModalButton accent={ACTIVITY_COLOR} onClick={save} loading={pending}>
          {pending ? "Saving…" : "Save template"}
        </ModalButton>
      </ModalFooter>
    </>
  );
}
