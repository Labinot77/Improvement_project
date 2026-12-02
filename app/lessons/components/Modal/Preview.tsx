"use client";

import { BookOpen } from "lucide-react";
import { ModalBody, ModalButton, ModalFooter, ModalHeader } from "@/app/components/Modal";
import { CATEGORY_META, IMPACT_META } from "@/app/lessons/constants/Main";
import { LESSON_COLOR } from "../Form_modal";
import type { Lesson } from "@/types/lessons";

interface Props {
  lesson: Lesson;
  onOpenChange: (open: boolean) => void;
}

// Read-only view of a lesson. Content only: the provider wraps it in <Modal>
export function LessonPreviewModal({ lesson, onOpenChange }: Props) {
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
              <p className="text-[10px] text-muted-foreground">{s.label}</p>
              <p className="mt-1 truncate text-sm font-medium" style={{ color: s.color ?? "var(--foreground)" }}>
                {s.value}
              </p>
            </div>
          ))}
        </div>
      </ModalBody>

      <ModalFooter>
        <ModalButton variant="secondary" onClick={() => onOpenChange(false)}>
          Close
        </ModalButton>
      </ModalFooter>
    </>
  );
}
