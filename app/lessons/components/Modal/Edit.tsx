"use client";

import { Pencil, Plus } from "lucide-react";
import { ModalHeader } from "@/app/components/Modal";
import type { Lesson } from "@/types/lessons";
import { LESSON_COLOR, LessonFormModal, type LessonFormValues } from "../Form_modal";
import { toast } from "@/lib/toast";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lesson?: Lesson;
  selectedDate?: string;
  onSave: (id: string | undefined, values: LessonFormValues) => void | Promise<void>;
}

// Content only: the provider wraps it in <Modal>
export function LessonModal({ onOpenChange, lesson, selectedDate, onSave }: Props) {
  const isEditing = !!lesson;

  return (
    <>
      <ModalHeader
        icon={isEditing ? <Pencil /> : <Plus />}
        color={LESSON_COLOR}
        title={isEditing ? "Edit lesson" : "Add lesson"}
        subtitle={isEditing ? "Refine the details of this lesson." : "Add the details now. You can always refine them later."}
      />
      <LessonFormModal
        key={lesson?.id ?? `new-${selectedDate ?? "today"}`}
        initial={lesson}
        selectedDate={selectedDate}
        onSave={async (values) => {
          await onSave(lesson?.id, values);
          onOpenChange(false);
          toast.success(isEditing ? "Lesson updated" : "Lesson saved", { description: values.title });
        }}
      />
    </>
  );
}
