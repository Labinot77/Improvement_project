"use client";

import { useModal } from "@/providers/Modalprovider";
import { useJournalModals } from "@/app/journal/components/useJournalModals";
import { keepScroll } from "@/lib/keepScroll";
import { saveLesson } from "@/app/lessons/actions/main";

/** Create actions pre-filled with a date. They open each section's existing form. */
export function useCreate() {
  const { open } = useModal();
  const journal = useJournalModals();
  return {
    task: (date: string) => open("progress_create", { date }),
    event: (date: string) => open("event_form", { date }),
    workout: (date: string) => open("workout_form", { date }),
    sleep: (date: string) => open("sleep_form", { date }),
    journal: (date: string) => journal.openForm({ date }),
    lesson: (date: string) => open("lesson", { selectedDate: date, onSave: (id, v) => keepScroll(() => saveLesson(id, v)) }),
  };
}
