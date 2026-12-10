"use client";

import { PREVIEW_CARD_HEIGHT } from "@/constants/ui";
import type { ReactNode } from "react";
import { motion } from "motion/react";
import { FADE } from "@/lib/motion";
import { cn } from "@/lib/utils";

/*
 * The card used by Journal and Lessons: every card in a list is the same height, whatever its
 * length. Longer text is cut with an ellipsis in the card only; the whole text is always in the
 * drawer the card opens.
 *
 *   header   small row at the top (date, mood, category…)
 *   title    optional, up to 2 lines
 *   lead     optional italic line (a journal prompt)
 *   body     the text, clamped to whatever room is left
 *   footer   small row pinned to the bottom
 */

type Props = {
  header: ReactNode;
  title?: string;
  lead?: string;
  body: string;
  /** Shown in muted italics when there's no body */
  empty?: string;
  footer: ReactNode;
  onOpen: () => void;
  /** Accessible name for the button, e.g. "Open entry for 4 December" */
  label: string;
};

/** Card height: fixed for every card in a list */


export function PreviewCard({ header, title, lead, body, empty, footer, onOpen, label }: Props) {
  // Lines of body text that fit under what's above it (the card's height is fixed)
  const lines = title ? (lead ? 3 : 4) : lead ? 6 : 7;
  return (
    // Appears with the shared CSS reveal (also before the app's JavaScript has loaded); Motion
    // only slides cards to their new place when filters change
    <motion.li layout="position" transition={FADE} className="reveal flex">
      <button
        type="button"
        onClick={onOpen}
        aria-label={label}
        className={cn(
          "group flex w-full flex-col overflow-hidden rounded-xl border border-border bg-card p-6 text-left transition hover:-translate-y-0.5 hover:border-primary/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
          PREVIEW_CARD_HEIGHT,
        )}
      >
        <span className="flex min-h-7 shrink-0 items-center justify-between gap-3">{header}</span>
        {title && <span className="mt-3 line-clamp-2 shrink-0 break-words text-lg font-medium leading-snug text-foreground">{title}</span>}
        {lead && <span className="mt-3 line-clamp-1 shrink-0 text-xs italic text-muted-foreground">{lead}</span>}
        <span
          className={cn("mt-3 block min-h-0 break-words text-sm leading-relaxed", body ? "whitespace-pre-line text-foreground/80" : "italic text-muted-foreground")}
          style={{ display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: lines, overflow: "hidden" }}
        >
          {body || empty}
        </span>
        <span className="mt-auto flex shrink-0 items-center justify-between gap-3 pt-4 text-xs text-muted-foreground">
          {footer}
          <span className="text-brand opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">Open →</span>
        </span>
      </button>
    </motion.li>
  );
}

/** The grid the cards sit in (same columns in Journal and Lessons) */
export function PreviewGrid({ children }: { children: ReactNode }) {
  return <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{children}</ul>;
}
