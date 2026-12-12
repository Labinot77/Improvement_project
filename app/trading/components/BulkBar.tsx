"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Download, Trash2, X } from "lucide-react";
import { SPRING_SOFT } from "@/lib/motion";
import { cn } from "@/lib/utils";

/*
 * The action bar for selected trades. It floats at the bottom of the screen (above the tab bar
 * on phones), so it never takes space in the page and is always within reach, whether you're at
 * the top of the stats or deep in the trade list. Only there while something is selected.
 * Esc clears the selection.
 */

const subscribe = () => () => {};

export function BulkBar({
  count,
  total,
  workspace,
  busy,
  onSelectAll,
  onExport,
  onDelete,
  onClear,
}: {
  /** Selected trades (among those your filters show) */
  count: number;
  /** All trades your filters show: offered as "Select all" when more than selected */
  total: number;
  workspace: string;
  /** An action is running: buttons wait */
  busy: boolean;
  onSelectAll: () => void;
  onExport: () => void;
  onDelete: () => void;
  onClear: () => void;
}) {
  // Rendered into <body> (after mount): fixed positioning can't be thrown off by page animations
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);

  useEffect(() => {
    if (!count) return;
    const onKey = (e: KeyboardEvent) => {
      // Esc clears the selection, unless a drawer/dialog is open (Esc closes that first)
      if (e.key === "Escape" && !document.querySelector("[role=dialog], [role=alertdialog]")) onClear();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count, onClear]);

  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {count > 0 && (
        <motion.div
          role="toolbar"
          aria-label={`${count} selected trade${count === 1 ? "" : "s"} in ${workspace}`}
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={SPRING_SOFT}
          className={cn(
            "fixed inset-x-3 z-40 mx-auto flex max-w-xl items-center gap-1 rounded-2xl border border-border bg-popover/95 p-1.5 pl-4 text-popover-foreground shadow-xl backdrop-blur-xl",
            // Above the phone tab bar (56px + home indicator); lower on wider screens
            "bottom-[calc(56px+env(safe-area-inset-bottom)+10px)] md:bottom-6",
          )}
        >
          <div className="min-w-0 flex-1" aria-live="polite">
            <p className="truncate text-sm font-semibold tabular-nums">
              {count} trade{count === 1 ? "" : "s"} selected
            </p>
            {count < total ? (
              <button type="button" onClick={onSelectAll} disabled={busy} className="truncate text-xs font-medium text-brand hover:underline disabled:opacity-50">
                Select all {total}
              </button>
            ) : (
              <p className="truncate text-xs text-muted-foreground">{total > 1 ? `All ${total} matching · ` : ""}{workspace}</p>
            )}
          </div>

          <button type="button" onClick={onExport} disabled={busy} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-50" aria-label="Export selected trades">
            <Download className="size-4" />
            <span className="max-sm:sr-only">Export</span>
          </button>
          <button type="button" onClick={onDelete} disabled={busy} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50" aria-label="Delete selected trades">
            <Trash2 className="size-4" />
            <span className="max-sm:sr-only">Delete</span>
          </button>
          <span aria-hidden className="mx-0.5 h-6 w-px bg-border" />
          <button type="button" onClick={onClear} disabled={busy} className="grid size-10 shrink-0 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50" aria-label="Clear selection" title="Clear selection (Esc)">
            <X className="size-4" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
