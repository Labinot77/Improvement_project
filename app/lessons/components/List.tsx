"use client";

import { useOptimistic, useTransition } from "react";
import { syncFailed } from "@/lib/syncError";
import { Masonry } from "@/app/components/Masonry";
import { AnimatePresence, motion } from "motion/react";
import { FADE } from "@/lib/motion";
import type { Lesson } from "@/types/lessons";
import { removeLesson, saveLesson } from "@/app/lessons/actions/main";
import { keepScroll } from "@/lib/keepScroll";
import { LessonCard } from "./Card";
import type { LessonFormValues } from "./Form_modal";

type Props = { lessons: Lesson[]; emptyText: string };

// Grid of lesson cards with optimistic delete
export function LessonList({ lessons, emptyText }: Props) {
  const [, startTransition] = useTransition();
  const [items, removeLocal] = useOptimistic(lessons, (state: Lesson[], id: string) =>
    state.filter((l) => l.id !== id),
  );

  // Hide right away, then delete on the server
  function deleteLesson(id: string) {
    startTransition(async () => {
      removeLocal(id);
      try {
        await keepScroll(() => removeLesson(id));
      } catch (err) {
        // The card comes back on its own (optimistic rollback)
        syncFailed("delete the lesson", () => deleteLesson(id), err);
      }
    });
  }

  // Save edits without jumping to the top of the page
  const updateLesson = (id: string, values: LessonFormValues) => keepScroll(() => saveLesson(id, values));

  if (items.length === 0)
    return (
      <p className="rounded-xl border border-border bg-card px-6 py-12 text-center text-muted-foreground">{emptyText}</p>
    );

  return (
    // Masonry: each card as tall as its own text, no empty space under short ones
    <Masonry
      columns={{ base: 1, sm: 2, xl: 3 }}
      className="gap-4 xl:gap-5"
      columnClassName="gap-4 xl:gap-5"
      wrapColumn={(col) => (
        <AnimatePresence initial={false} mode="popLayout">
          {col}
        </AnimatePresence>
      )}
    >
        {items.map((lesson) => (
          <motion.div
            key={lesson.id}
            layout
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={FADE}
          >
            <LessonCard lesson={lesson} onUpdate={updateLesson} onDelete={() => deleteLesson(lesson.id)} />
          </motion.div>
        ))}
    </Masonry>
  );
}
