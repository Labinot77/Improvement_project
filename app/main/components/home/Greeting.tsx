"use client";

import { useSyncExternalStore } from "react";
import { NotebookPen, Plus } from "lucide-react";
import { useModal } from "@/providers/Modalprovider";
import { useJournalModals } from "@/app/journal/components/useJournalModals";
import { today } from "@/lib/mics/date";

const INTENTIONS = [
  "Do fewer things, and do them well.",
  "Start with the one task that makes the rest easier.",
  "Rest is part of the work.",
  "Progress, not perfection.",
  "Protect your mornings.",
  "Be kind to yourself today.",
  "Small steps, every day.",
  "Finish what you start before starting something new.",
  "Move your body, clear your head.",
  "Leave today a little better than you found it.",
];

// Time of day and date come from the browser so they match your clock
const noop = () => () => {};
function useNow() {
  return useSyncExternalStore(noop, () => new Date().toDateString() + "|" + new Date().getHours(), () => null);
}

export function Greeting({ name }: { name?: string }) {
  const { open } = useModal();
  const journal = useJournalModals();
  const now = useNow();
  const [dateStr, hourStr] = now?.split("|") ?? [];
  const date = dateStr ? new Date(dateStr) : null;
  const hour = Number(hourStr);
  const hello = !date ? "Welcome back" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const dayOfYear = date ? Math.floor((date.getTime() - new Date(date.getFullYear(), 0, 0).getTime()) / 86_400_000) : 0;

  return (
    <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground" suppressHydrationWarning>
          {date?.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }) ?? " "}
        </p>
        <h1 className="mt-1 text-[28px] font-semibold leading-tight tracking-tight sm:text-[32px]">
          {hello}
          {name && (
            <>
              , <span className="text-gradient">{name}</span>
            </>
          )}
        </h1>
        <p className="mt-1.5 text-[15px] text-muted-foreground">{date ? INTENTIONS[dayOfYear % INTENTIONS.length] : " "}</p>
      </div>

      <div className="flex shrink-0 gap-2">
        <button
          type="button"
          onClick={() => journal.openForm({ date: today() })}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-sm font-medium transition hover:bg-muted active:scale-[0.98]"
        >
          <NotebookPen className="size-4 text-muted-foreground" /> Write
        </button>
        <button
          type="button"
          onClick={() => open("progress_create", {})}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-brand px-3.5 text-sm font-medium text-primary-foreground shadow-sm transition hover:brightness-110 active:scale-[0.98]"
        >
          <Plus className="size-4" /> New task
        </button>
      </div>
    </header>
  );
}
