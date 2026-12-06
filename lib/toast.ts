import { toast as sonner, type ExternalToast } from "sonner";

/*
 * The app's toasts. Import `toast` from here, not from "sonner", so this rule applies everywhere:
 *   phones   routine confirmations ("Saved", "Deleted"…) are skipped. The screen already shows the
 *            change, and a toast would only cover the page. Errors, warnings and toasts with an
 *            action (like Undo) still show.
 *   larger   everything shows, top-centre (see the Toaster in app/layout.tsx).
 */

const isPhone = () => typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;

function success(message: Parameters<typeof sonner.success>[0], data?: ExternalToast) {
  if (isPhone() && !data?.action) return "";
  return sonner.success(message, data);
}

export const toast: typeof sonner = Object.assign((...args: Parameters<typeof sonner>) => sonner(...args), sonner, { success });
