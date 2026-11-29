"use client";

import { BookOpen, Pencil, Trash2 } from "lucide-react";
import { ModalBody, ModalButton, ModalFooter, ModalHeader } from "@/app/components/Modal";
import { useModal } from "@/providers/Modalprovider";
import { MoodChip } from "../MoodChips";
import { formatDay, moodOf, wordCount } from "@/constants/journal";
import type { JournalEntry, JournalFormValues } from "@/types/journal";

type Props = {
  entry: JournalEntry;
  onSave: (values: JournalFormValues) => Promise<void>;
  onDelete: () => Promise<void>;
};

export function JournalPreviewModal({ entry, onSave, onDelete }: Props) {
  const { open, closeAll } = useModal();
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

  function edit() {
    // open("journal_form", { entry, onSave });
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
        closeAll();
      },
    });
  }

  return (
    <>
      <ModalHeader
        icon={<BookOpen />}
        color="#34d399"
        eyebrow="Journal entry"
        title={formatDay(entry.date, true)}
        aside={<MoodChip mood={entry.mood} />}
      />

      <ModalBody>
        {entry.prompt && (
          <div className="rounded-2xl bg-emerald-400/[0.06] p-4 ring-1 ring-emerald-300/10">
            <p className="font-serif text-sm italic leading-relaxed text-zinc-300">{entry.prompt}</p>
          </div>
        )}

        <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-200">{entry.content}</p>

        <div className="grid grid-cols-3 gap-2">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">{s.label}</p>
              <p className="mt-1 text-sm font-medium text-zinc-100">{s.value}</p>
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
        <ModalButton accent="#34d399" onClick={edit}>
          <Pencil /> Edit
        </ModalButton>
      </ModalFooter>
    </>
  );
}
