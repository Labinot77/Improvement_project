"use client";

import { useState } from "react";
import { useModal } from "@/providers/Modalprovider";
import { BellRing, Info, Loader2 } from "lucide-react";
import { useNotifications } from "./NotificationsProvider";

/**
 * Next to a reminder: whether it will actually reach you, and (from a click, never by itself)
 * turning notifications on for this device. Says plainly when the browser can't, or they're blocked.
 */
export function NotificationPermissionHint() {
  const { state, support, permission, deviceOn, enableDevice } = useNotifications();
  const modal = useModal();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  let text: React.ReactNode = null;
  let action: React.ReactNode = null;

  if (state && !state.settings.reminders) text = <>Reminders are off in <button type="button" onClick={() => modal.open("settings", { section: "notifications" })} className="font-medium underline">Settings</button>.</>;
  else if (state && !state.settings.enabled) text = <>Notifications are muted. Reminders will wait in the notification centre.</>;
  else if (permission === "denied") text = <>Notifications are blocked for this site, so reminders only appear inside the app. Allow them in your browser&apos;s site settings.</>;
  else if (support.needsInstall) text = <>On iPhone, add the app to your Home Screen to get reminders while it&apos;s closed. Until then they appear inside the app.</>;
  else if (!support.notifications) text = <>This browser can&apos;t show notifications. Reminders will appear inside the app.</>;
  else if (!deviceOn || permission !== "granted") {
    text = <>Allow notifications to get this reminder even when the app is closed.</>;
    action = (
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setMessage(await enableDevice());
          setBusy(false);
        }}
        className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg bg-primary/12 px-2.5 text-xs font-medium text-brand transition-colors hover:bg-primary/20 disabled:opacity-60"
      >
        {busy ? <Loader2 className="size-3.5 animate-spin" /> : <BellRing className="size-3.5" />} Allow
      </button>
    );
  }
  if (!text) return null;

  return (
    <div className="flex items-start gap-2 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
      <Info className="mt-0.5 size-3.5 shrink-0" />
      <span className="min-w-0 flex-1">
        {text}
        {message && <span className="mt-1 block text-destructive">{message}</span>}
      </span>
      {action}
    </div>
  );
}
