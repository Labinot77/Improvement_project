import { toast as sonner } from "sonner";

/*
 * The app's toasts: only for things that went wrong (and task reminders). Saves, updates and deletes that succeed
 * show no toast (the screen already shows the change). There is deliberately no `success`
 * here, so one can't be added back by accident. Import from here, not from "sonner".
 * Failures from optimistic updates go through syncFailed() (lib/syncError.ts), which adds Retry.
 */
export const toast = {
  error: sonner.error,
  warning: sonner.warning,
  dismiss: sonner.dismiss,
  /** A task reminder that came due while the app is open (not a success message) */
  reminder: (title: string, opts: { id: string; description?: string; onOpen?: () => void }) =>
    sonner(title, {
      id: `reminder-${opts.id}`,
      description: opts.description,
      duration: 12_000,
      icon: "🔔",
      action: opts.onOpen ? { label: "Open", onClick: opts.onOpen } : undefined,
    }),
};
