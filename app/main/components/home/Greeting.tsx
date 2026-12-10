"use client";

import { NotificationBell } from "@/app/components/notifications/NotificationCenter";
import { useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Pencil } from "lucide-react";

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

// Today's intention is kept in this browser, one per day
const KEY = "intention:";
const listeners = new Set<() => void>();
function readIntention(day: string) {
  try {
    return localStorage.getItem(KEY + day);
  } catch {
    return null;
  }
}
function writeIntention(day: string, text: string) {
  try {
    if (text) localStorage.setItem(KEY + day, text);
    else localStorage.removeItem(KEY + day);
  } catch {
    // Storage can be unavailable (private mode); the intention just won't persist
  }
  listeners.forEach((l) => l());
}
function useIntention(day: string | null) {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => (day ? readIntention(day) : null),
    () => null,
  );
}

export function Greeting({ name }: { name?: string }) {
  const now = useNow();
  const [dateStr, hourStr] = now?.split("|") ?? [];
  const date = dateStr ? new Date(dateStr) : null;
  const hour = Number(hourStr);
  const hello = !date ? "Welcome back" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const dayOfYear = date ? Math.floor((date.getTime() - new Date(date.getFullYear(), 0, 0).getTime()) / 86_400_000) : 0;

  const saved = useIntention(dateStr ?? null);
  const [editing, setEditing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const suggestion = date ? INTENTIONS[dayOfYear % INTENTIONS.length] : " ";

  function save() {
    if (dateStr) writeIntention(dateStr, (inputRef.current?.value ?? "").trim().slice(0, 140));
    setEditing(false);
  }

  return (
    // Quick add, search and the account menu live in the top bar above this header
    <header>
      <div className="min-w-0">
        <div className="flex items-center justify-between gap-3">
          {/* min-h keeps the line's height before the date is known, so nothing below moves */}
          <p className="min-h-5 text-sm text-muted-foreground" suppressHydrationWarning>
            {date?.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }) ?? " "}
          </p>
          {/* Phones have no top bar: the bell sits up here */}
          <NotificationBell className="-my-2 -mr-1.5 md:hidden" />
        </div>
        <h1 className="mt-1 text-[1.75rem] sm:text-display font-semibold leading-tight tracking-tight">
          {hello}
          {name && (
            <>
              , <span className="text-gradient">{name}</span>
            </>
          )}
        </h1>

        {/* Daily intention: your own words, or a suggestion until you set one */}
        <div className="mt-2 flex min-h-9 max-w-2xl items-center gap-2">
          <span className="shrink-0 text-xs font-medium uppercase tracking-[0.08em] text-brand">Intention</span>
          <AnimatePresence mode="wait" initial={false}>
            {editing ? (
              <motion.form
                key="edit"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  save();
                }}
                className="flex min-w-0 flex-1 items-center gap-1.5"
              >
                <input
                  ref={inputRef}
                  autoFocus
                  defaultValue={saved ?? ""}
                  placeholder={suggestion}
                  maxLength={140}
                  aria-label="Today's intention"
                  onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
                  className="h-9 min-w-0 flex-1 rounded-lg border border-input bg-card px-3 text-md outline-none focus-visible:border-primary/70 focus-visible:ring-2 focus-visible:ring-primary/20"
                />
                <button type="submit" aria-label="Save intention" className="grid size-9 shrink-0 place-items-center rounded-lg bg-gradient-brand text-primary-foreground">
                  <Check className="size-4" />
                </button>
              </motion.form>
            ) : (
              <motion.button
                key="view"
                type="button"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                onClick={() => setEditing(true)}
                className="group/intent flex min-w-0 items-center gap-2 rounded-lg px-1.5 py-1 text-left text-md transition-colors hover:bg-muted"
                title="Set today's intention"
              >
                <span className={`truncate ${saved ? "text-foreground" : "text-muted-foreground"}`}>{saved ?? suggestion}</span>
                <Pencil className="size-3.5 shrink-0 text-muted-foreground transition-opacity [@media(hover:hover)]:opacity-0 group-hover/intent:opacity-100 group-focus-visible/intent:opacity-100" />
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>

    </header>
  );
}
