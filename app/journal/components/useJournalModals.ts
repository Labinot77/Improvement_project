"use client";

import { useModal } from "@/providers/Modalprovider";
import { deleteEntry, saveEntry } from "@/app/journal/actions/main";
import { keepScroll } from "@/lib/keepScroll";
import type { JournalEntry, JournalFormValues } from "@/types/journal";
import { toast } from "@/lib/toast";

// Open the journal form / preview modals wired to the server actions
export function useJournalModals() {
  const { open } = useModal();

  const save = (id: string | null) => async (values: JournalFormValues) => {
    const res = await keepScroll(() => saveEntry(id, values));
    if (res.error) throw new Error(res.error);
    toast.success(id ? "Entry updated" : "Entry saved");
  };

  const remove = async (id: string) => {
    const res = await keepScroll(() => deleteEntry(id));
    if (res.error) throw new Error(res.error);
  };

  const openForm = (opts?: { entry?: JournalEntry; date?: string }) =>
    open("journal_form", {
      entry: opts?.entry,
      defaultDate: opts?.date,
      onSave: save(opts?.entry?.id ?? null),
    });

  /** `onChanged` runs after the entry is saved or deleted (for lists holding extra, older entries) */
  const openPreview = (entry: JournalEntry, opts?: { onChanged?: () => void }) =>
    open("journal_preview", {
      entry,
      // Editing from the preview: the preview closes itself after saving (see Preview.edit)
      onSave: async (values: JournalFormValues) => {
        await save(entry.id)(values);
        opts?.onChanged?.();
      },
      onDelete: async () => {
        await remove(entry.id);
        opts?.onChanged?.();
      },
    });

  return { openForm, openPreview };
}