import { toast } from "@/lib/toast";

/**
 * Optimistic updates roll back on their own (useOptimistic drops the change
 * when the server call fails); this tells the user it happened and offers a retry.
 */
export function syncFailed(what: string, retry?: () => void, err?: unknown) {
  // Production builds replace server error messages with a long generic one; only show short, real reasons
  const msg = err instanceof Error ? err.message : "";
  const reason = msg && msg.length <= 80 && !/production|server components/i.test(msg) ? msg.replace(/\.$/, "") : undefined;
  toast.error(`Couldn't ${what}`, {
    description: reason ? `${reason}. Your change was undone.` : "Your change was undone. Check your connection and try again.",
    action: retry ? { label: "Retry", onClick: retry } : undefined,
    duration: 8000,
  });
}
