"use client";

import { BookOpen, Pencil, Trash2 } from "lucide-react";
import { toast } from "@/lib/toast";
import { useModal } from "@/providers/Modalprovider";
import { removeLesson, saveLesson } from "@/app/lessons/actions/main";
import { ModalBody, ModalButton, ModalFooter, ModalHeader } from "@/app/components/Modal";
import { CATEGORY_META, IMPACT_META } from "@/app/lessons/constants/Main";
import { LESSON_COLOR, type LessonFormValues } from "../Form_modal";
import type { Lesson } from "@/types/lessons";
import { orThrow } from "@/lib/orThrow";

interface Props {
  lesson: Lesson;
  onOpenChange: (open: boolean) => void;
  /** Save an edit (the Lessons list passes its own, which keeps its view in step) */
  onSave?: (id: string, values: LessonFormValues) => Promise<void>;
  /** Delete (the Lessons list passes its own, which hides the card right away) */
  onDelete?: () => void | Promise<void>;
}

// A lesson in full, with Edit and Delete. Content only: the provider wraps it in <Modal>.
// Opened from Lessons, the overview and the calendar; without handlers it saves / deletes directly.
export function LessonPreviewModal({ lesson, onOpenChange, onSave, onDelete }: Props) {
  const { open } = useModal();

  // Edit opens the form on top; after saving, this drawer closes too (it would show the old text)
  function edit() {
    open("lesson", {
      lesson,
      onSave: async (id: string | undefined, values: LessonFormValues) => {
        await (onSave ? onSave(id ?? lesson.id, values) : orThrow(saveLesson(id ?? lesson.id, values)));
        onOpenChange(false);
      },
    });
  }

  function remove() {
    open("confirm", {
      title: "Delete lesson",
      description: `Are you sure you want to delete "${lesson.title}"? This can't be undone.`,
      itemName: lesson.title, // the dialog quotes it and shows "“…” deleted" afterwards
      confirmLabel: "Delete",
      destructive: true,
      onConfirm: async () => {
        if (onDelete) await onDelete();
        else {
          try {
            await orThrow(removeLesson(lesson.id));
          } catch (err) {
            return void toast.error(err instanceof Error ? err.message : "Couldn't delete the lesson.");
          }
        }
        onOpenChange(false);
      },
    });
  }

  const category = CATEGORY_META[lesson.category];
  const impact = IMPACT_META[lesson.impact];
  const day = new Date(`${lesson.date}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const stats = [
    { label: "Category", value: `${category.icon} ${lesson.category}`, color: category.color },
    { label: "Impact", value: impact.label, color: impact.color },
    { label: "Logged", value: new Date(`${lesson.date}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) },
  ];

  return (
    <>
      <ModalHeader icon={<BookOpen />} color={LESSON_COLOR} eyebrow="Lesson" title={lesson.title} subtitle={day} />

      <ModalBody>
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
          {lesson.body || <span className="text-muted-foreground">No details written for this lesson.</span>}
        </p>

        <div className="grid grid-cols-3 gap-2">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl border border-border bg-foreground/[0.03] p-3">
              <p className="text-2xs text-muted-foreground">{s.label}</p>
              <p className="mt-1 truncate text-sm font-medium" style={{ color: s.color ?? "var(--foreground)" }}>
                {s.value}
              </p>
            </div>
          ))}
        </div>
      </ModalBody>

      <ModalFooter
        start={
          <ModalButton variant="danger" onClick={remove}>
            <Trash2 /> Delete
          </ModalButton>
        }
      >
        <ModalButton accent={LESSON_COLOR} onClick={edit}>
          <Pencil /> Edit
        </ModalButton>
      </ModalFooter>
    </>
  );
}
