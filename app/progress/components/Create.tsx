"use client";

import { useState, useTransition } from "react";
import { Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { DatePicker } from "@/components/ui/date-picker";
import { createTask, editTask } from "@/app/progress/actions/main";
import {
  FieldMessage,
  ModalBody,
  ModalButton,
  ModalField,
  ModalFooter,
  ModalHeader,
  modalField,
  modalSelect,
  modalSelectContent,
  modalTextarea,
  fieldInvalid,
} from "@/app/components/Modal";
import { cn } from "@/lib/utils";
import { keepScroll } from "@/lib/keepScroll";
import { today } from "@/lib/mics/date";
import { capitalizeFirstLetter } from "@/lib/mics/helpers";
import { CATEGORIES, DEFAULT_CATEGORY } from "@/constants/progress/template";
import type { TodoTask } from "@/types/Progress/progress";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Date for a new task (YYYY-MM-DD). Defaults to today. */
  date?: string;
  /** Edit this task instead of creating one */
  task?: TodoTask;
}

const PRIORITIES = [
  { value: "0", label: "None" },
  { value: "3", label: "Low" },
  { value: "2", label: "Medium" },
  { value: "1", label: "High" },
];

/** New / edit task drawer, shared by To-do, the overview and the calendar. */
export function TaskModal({ onOpenChange, date, task }: Props) {
  const editing = !!task;
  const base = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : today();

  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [category, setCategory] = useState<string>(task?.category ?? DEFAULT_CATEGORY);
  const [due, setDue] = useState(task?.date ?? base);
  const [time, setTime] = useState(task?.dueTime ?? "");
  const [priority, setPriority] = useState(String(task?.priority ?? 0));
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [pending, startTransition] = useTransition();
  const MAX_TITLE = 200;
  const titleError = !title.trim() ? "Give the task a name." : title.trim().length > MAX_TITLE ? `Keep it under ${MAX_TITLE} characters.` : null;
  const timeError = time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? "Use a time like 09:30." : null;

  function save() {
    const clean = capitalizeFirstLetter(title.trim());
    setTouched(true);
    if (titleError || timeError || pending) return;
    setError(null);
    const fields = {
      date: due,
      title: clean,
      description,
      category,
      priority: Number(priority) || null,
      dueTime: time || null,
    };

    startTransition(async () => {
      try {
        await keepScroll(() => (task ? editTask(task.id, fields) : createTask(fields)));
        onOpenChange(false);
        toast.success(editing ? "Task updated" : "Task added", { description: clean });
      } catch {
        setError("Couldn't save the task. Your changes are still here, so try again.");
      }
    });
  }

  return (
    <>
      <ModalHeader
        icon={editing ? <Pencil /> : <Plus />}
        color="var(--primary)"
        title={editing ? "Edit task" : "New task"}
        subtitle={editing ? "Changes show everywhere the task appears." : "Add the details now. You can always refine them later."}
      />

      <ModalBody>
        <ModalField label="Task" htmlFor="task-title" error={touched ? titleError : null}>
          <input
            id="task-title"
            autoFocus={!editing}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => title && setTouched(true)}
            onKeyDown={(e) => e.key === "Enter" && save()}
            placeholder="What needs doing?"
            aria-invalid={touched && !!titleError}
            className={cn(modalField, touched && titleError && fieldInvalid)}
          />
        </ModalField>

        <ModalField label={<>Description <span className="text-muted-foreground/75">(optional)</span></>} htmlFor="task-description">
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
          <ModalField label="Date">
            <DatePicker value={due} onChange={setDue} aria-label="Date" />
          </ModalField>
          <ModalField label={<>Time <span className="text-muted-foreground/75">(optional)</span></>} htmlFor="task-time">
            <input
              id="task-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              aria-invalid={!!timeError}
              className={cn(modalField, timeError && fieldInvalid)}
            />
            <FieldMessage error={timeError} />
          </ModalField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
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
          <div>
            <span className="mb-2 block text-sm font-medium">Priority</span>
            <ToggleGroup type="single" value={priority} onValueChange={(v) => v && setPriority(v)} className="flex w-full gap-1.5" spacing={2} aria-label="Priority">
              {PRIORITIES.map((p) => (
                <ToggleGroupItem
                  key={p.value}
                  value={p.value}
                  className="h-10 flex-1 rounded-lg border border-border px-1 text-xs text-muted-foreground hover:bg-muted data-[state=on]:border-primary/60 data-[state=on]:bg-primary/12 data-[state=on]:text-foreground"
                >
                  {p.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        </div>
      </ModalBody>

      <ModalFooter cancel error={error}>
        <ModalButton onClick={save} loading={pending}>
          {pending ? "Saving…" : editing ? "Save changes" : "Save task"}
        </ModalButton>
      </ModalFooter>
    </>
  );
}
