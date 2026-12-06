"use client";

import { useState, useTransition } from "react";
import { ListOrdered, Plus, Trash2, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ModalBody, ModalButton, ModalFooter, ModalHeader, modalField } from "@/app/components/Modal";
import { keepScroll } from "@/lib/keepScroll";
import { useModal } from "@/providers/Modalprovider";
import { ACTIVITY_COLOR, COMMON_EXERCISES } from "@/constants/fitness";
import { removeTemplate, saveTemplate } from "@/app/activity/actions/main";
import type { WorkoutTemplate } from "@/types/fitness";
import { toast } from "@/lib/toast";

type Row = { key: number; name: string; sets: string; reps: string };
type Props = { onOpenChange: (open: boolean) => void; template?: WorkoutTemplate };

const FIELD = `${modalField} h-10 px-3`; // compact for the exercise rows
let nextKey = 0;

// Modal: create or edit one day of the workout program
export function TemplateModal({ onOpenChange, template }: Props) {
  const { setDismissLocked } = useModal();
  const [name, setName] = useState(template?.name ?? "");
  const [rows, setRows] = useState<Row[]>(() =>
    (template?.exercises.length ? template.exercises : [{ name: "", sets: 3, reps: 8 }]).map((e) => ({
      key: nextKey++,
      name: e.name,
      sets: String(e.sets),
      reps: String(e.reps),
    })),
  );
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  // Update one row
  const patch = (key: number, field: keyof Row, value: string) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, [field]: value } : r)));

  // Run a server call, close on success
  function run(fn: () => Promise<{ error?: string } | void>) {
    setDismissLocked(true);
    startTransition(async () => {
      try {
        const res = await keepScroll(fn);
        if (res && res.error) return setError(res.error);
        onOpenChange(false);
        toast.success("Program updated");
      } catch {
        setError("Something went wrong. Try again.");
      } finally {
        setDismissLocked(false);
      }
    });
  }

  return (
    <>
      <ModalHeader
        icon={<ListOrdered />}
        color={ACTIVITY_COLOR}
        title={template ? "Edit program day" : "New program day"}
        subtitle="A workout you repeat, like Push, Pull or Legs."
      />

      <ModalBody>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Workout name, e.g. Push day" className={modalField} />

        <datalist id="template-exercises">
          {COMMON_EXERCISES.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>

        <div className="grid grid-cols-[1fr_3.5rem_3.5rem_2rem] items-center gap-2 text-xs text-muted-foreground">
          <span>Exercise</span>
          <span>Sets</span>
          <span>Reps</span>
          <span />
          {rows.map((r) => (
            <div key={r.key} className="contents">
              <Input list="template-exercises" value={r.name} onChange={(e) => patch(r.key, "name", e.target.value)} placeholder="Bench press" className={FIELD} />
              <Input type="number" min={1} value={r.sets} onChange={(e) => patch(r.key, "sets", e.target.value)} className={FIELD} />
              <Input type="number" min={1} value={r.reps} onChange={(e) => patch(r.key, "reps", e.target.value)} className={FIELD} />
              <button
                type="button"
                aria-label="Remove exercise"
                onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                className="grid size-8 place-items-center rounded-full text-muted-foreground/75 hover:text-foreground/80"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setRows((rs) => [...rs, { key: nextKey++, name: "", sets: "3", reps: "8" }])}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border text-sm text-muted-foreground transition hover:border-border hover:text-foreground"
        >
          <Plus className="size-4" /> Add exercise
        </button>
      </ModalBody>

      <ModalFooter cancel
        error={error}
        start={
          template && (
            <ModalButton
              variant="danger"
              icon
              aria-label="Delete program day"
              disabled={pending}
              onClick={() => run(() => removeTemplate(template.id))}
            >
              <Trash2 />
            </ModalButton>
          )
        }
      >
        <ModalButton
          accent={ACTIVITY_COLOR}
          disabled={pending}
          onClick={() =>
            run(() =>
              saveTemplate(template?.id ?? null, {
                name,
                exercises: rows.map((r) => ({ name: r.name, sets: Number(r.sets), reps: Number(r.reps) })),
              }),
            )
          }
        >
          {pending ? "Saving…" : "Save"}
        </ModalButton>
      </ModalFooter>
    </>
  );
}
