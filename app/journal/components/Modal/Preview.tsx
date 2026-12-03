"use client";

import { BookOpen, Pencil, Trash2 } from "lucide-react";
import { ModalBody, ModalButton, ModalFooter, ModalHeader } from "@/app/components/Modal";
import { useModal } from "@/providers/Modalprovider";
import { MoodChip } from "../MoodChips";
import { formatDay, moodOf, wordCount } from "@/constants/journal";
import type { JournalEntry, JournalFormValues } from "@/types/journal";

type Props = {
  onOpenChange: (open: boolean) => void;
  entry: JournalEntry;
  onSave: (values: JournalFormValues) => Promise<void>;
  onDelete: () => Promise<void>;
};

export function JournalPreviewModal({ onOpenChange, entry, onSave, onDelete }: Props) {
  const { open } = useModal();
  const mood = moodOf(entry.mood);

  const stats = [
    { label: "Mood", value: `${mood.emoji} ${mood.label}` },
    { label: "Words", value: String(wordCount(entry.content)) },
    {
      label: "Updated",
      value: new Date(entry.updatedAt).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
      }),
    },
  ];

  // Edit opens the form on top of this preview; after saving, the preview closes too
  // (it would show the old text), returning to whatever was open underneath
  function edit() {
    open("journal_form", {
      entry,
      onSave: async (values) => {
        await onSave(values);
        onOpenChange(false);
      },
    });
  }

  function remove() {
    open("confirm", {
      title: "Delete this entry?",
      description: "This can't be undone.",
      itemName: formatDay(entry.date, true),
      confirmLabel: "Delete",
      cancelLabel: "Keep it",
      destructive: true,
      onConfirm: async () => {
        await onDelete();
        onOpenChange(false); // back to whatever was open underneath
      },
    });
  }

  return (
    <>
      <ModalHeader
        icon={<BookOpen />}
        color="var(--primary)"
        eyebrow="Journal entry"
        title={formatDay(entry.date, true)}
        aside={<MoodChip mood={entry.mood} />}
      />

      <ModalBody>
        {entry.prompt && (
          <div className="rounded-xl bg-primary/[0.06] p-4 ring-1 ring-primary/10">
            <p className="text-sm italic leading-relaxed text-foreground/80">{entry.prompt}</p>
          </div>
        )}

        <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">{entry.content}</p>

        <div className="grid grid-cols-3 gap-2">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl border border-border bg-foreground/[0.03] p-3">
              <p className="text-2xs text-muted-foreground">{s.label}</p>
              <p className="mt-1 text-sm font-medium text-foreground">{s.value}</p>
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
        <ModalButton accent="var(--primary)" onClick={edit}>
          <Pencil /> Edit
        </ModalButton>
      </ModalFooter>
    </>
  );
}
