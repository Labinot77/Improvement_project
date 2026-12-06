import { toast as sonner } from "sonner";

/*
 * The app's toasts: only for things that went wrong. Saves, updates and deletes that succeed
 * show no toast (the screen already shows the change). There is deliberately no `success`
 * here, so one can't be added back by accident. Import from here, not from "sonner".
 * Failures from optimistic updates go through syncFailed() (lib/syncError.ts), which adds Retry.
 */
export const toast = {
  error: sonner.error,
  warning: sonner.warning,
  dismiss: sonner.dismiss,
};
