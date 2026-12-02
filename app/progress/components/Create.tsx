"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createTask } from "@/app/progress/actions/main";
import {
  ModalBody,
  ModalButton,
  ModalField,
  ModalFooter,
  ModalHeader,
  modalField,
  modalSelect,
  modalSelectContent,
  modalTextarea,
} from "@/app/components/Modal";
import { keepScroll } from "@/lib/keepScroll";
import { formatDate, today } from "@/lib/mics/date";
import { capitalizeFirstLetter } from "@/lib/mics/helpers";
import { CATEGORIES, DEFAULT_CATEGORY, DUE_DAYS } from "@/constants/progress/template";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** First day offered in the "Due" dropdown (YYYY-MM-DD). Defaults to today. */
  date?: string;
}

// Today + the next few days, keyed by YYYY-MM-DD
function dueOptions(base: string) {
  return Array.from({ length: DUE_DAYS }, (_, i) => {
    const d = new Date(`${base}T12:00:00`);
    d.setDate(d.getDate() + i);
    const label =
      i === 0
        ? "Today"
        : i === 1
          ? "Tomorrow"
          : d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    return { value: formatDate(d), label };
  });
}

export function TaskModal({ onOpenChange, date }: Props) {
  const base = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : today();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>(DEFAULT_CATEGORY);
  const [due, setDue] = useState(base);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const options = dueOptions(base);

  function save() {
    const clean = title.trim();
    if (!clean || pending) return;
    setError(null);

    startTransition(async () => {
      try {
        await keepScroll(() =>
          createTask({
            date: due,
            title: capitalizeFirstLetter(clean),
            description,
            category,
          }),
        );
        onOpenChange(false);
        toast.success("Task added", { description: capitalizeFirstLetter(clean) });
      } catch {
        setError("Couldn't save the task. Please try again.");
      }
    });
  }

  return (
    <>
      <ModalHeader
        icon={<Plus />}
        color="var(--primary)"
        title="New task"
        subtitle="Add the details now. You can always refine them later."
      />

      <ModalBody>
        <ModalField label="Task" htmlFor="task-title">
          <input
            id="task-title"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && save()}
            placeholder="What needs doing?"
            className={modalField}
          />
        </ModalField>

        <ModalField
          label={<>Description <span className="text-muted-foreground/75">(optional)</span></>}
          htmlFor="task-description"
        >
          <textarea
            id="task-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder="Add any notes or context…"
            className={modalTextarea}
          />
        </ModalField>

        <div className="grid grid-cols-2 gap-4">
          <ModalField label="Category" htmlFor="task-category">
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger id="task-category" className={modalSelect}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={modalSelectContent}>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </ModalField>

          <ModalField label="Due" htmlFor="task-due">
            <Select value={due} onValueChange={setDue}>
              <SelectTrigger id="task-due" className={modalSelect}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={modalSelectContent}>
                {options.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </ModalField>
        </div>
      </ModalBody>

      <ModalFooter cancel error={error}>
        <ModalButton onClick={save} disabled={!title.trim() || pending}>
          {pending ? "Saving…" : "Save task"}
        </ModalButton>
      </ModalFooter>
    </>
  );
}
