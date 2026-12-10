"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonText } from "@/app/components/loading";
import { useState, type ReactNode } from "react";
import { Bell, BellOff, BellRing, Loader2, Send } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { CARD } from "@/constants/ui";
import { CATEGORIES } from "@/constants/progress/template";
import { useNotifications } from "@/app/components/notifications/NotificationsProvider";

/*
 * Settings › Notifications. Saved to the account (every device follows), except "this device",
 * which is this browser's own push subscription. Muting keeps recording reminders (they wait in
 * the notification centre); unmuting doesn't replay old ones.
 */
export function NotificationSettings() {
  const { state, ready, support, permission, deviceOn, updateSettings, enableDevice, disableDevice, sendTest } = useNotifications();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);

  // Not loaded yet: the settings' rows as placeholders, not a wrong "sign in" message
  if (!state && !ready)
    return (
      <div className={cn(CARD, "divide-y divide-border")} aria-busy="true">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center justify-between gap-6 px-6 py-5">
            <SkeletonText lines={2} className="max-w-sm flex-1" />
            <Skeleton className="h-6 w-11 shrink-0 rounded-full" />
          </div>
        ))}
      </div>
    );
  if (!state) return <div className={cn(CARD, "px-6 py-5 text-sm text-muted-foreground")}>Sign in to set up notifications.</div>;
  const s = state.settings;

  async function save(patch: Parameters<typeof updateSettings>[0]) {
    setMessage(null);
    const err = await updateSettings(patch);
    if (err) setMessage({ text: err, error: true });
  }
  async function act(key: string, fn: () => Promise<string | null | void>) {
    setBusy(key);
    setMessage(null);
    const out = await fn();
    setBusy(null);
    if (out) setMessage({ text: out, error: key !== "test" });
  }

  const device =
    permission === "unsupported" || !support.notifications
      ? { label: "Not supported", tone: "muted", hint: support.needsInstall ? "On iPhone and iPad, add the app to your Home Screen (Share › Add to Home Screen), then open it from there to turn notifications on." : "This browser can't show notifications. Reminders still appear inside the app and in the notification centre." }
      : permission === "denied"
        ? { label: "Blocked", tone: "bad", hint: "Notifications are blocked for this site. Allow them in your browser's site settings (the icon next to the address, or Settings › Notifications on your phone), then come back here." }
        : deviceOn && permission === "granted"
          ? { label: "On", tone: "good", hint: support.push ? "This device gets reminders even when the app is closed." : "This device shows reminders while the app is open." }
          : { label: "Off", tone: "muted", hint: support.needsInstall ? "On iPhone, add the app to your Home Screen first." : "Turn on to get reminders on this device, even when the app is closed. Your browser will ask for permission." };

  return (
    <div className={cn(CARD, "divide-y divide-border overflow-hidden")} id="notifications">
      <Row
        title="Notifications"
        hint={s.enabled ? "Reminders pop up and can play a sound." : "Muted: reminders are still recorded in the notification centre, without pop-ups, browser notifications or sounds. Unmuting won't replay old ones."}
      >
        <div role="radiogroup" aria-label="Notifications" className="flex w-full rounded-lg bg-muted p-0.5 sm:w-60">
          {[
            { on: true, label: "Enabled", icon: Bell },
            { on: false, label: "Muted", icon: BellOff },
          ].map(({ on, label, icon: Icon }) => (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={s.enabled === on}
              onClick={() => save({ enabled: on })}
              className={cn("flex h-7 flex-1 items-center justify-center gap-1.5 rounded-md text-xs transition-colors", s.enabled === on ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground")}
            >
              <Icon className="size-3.5" /> {label}
            </button>
          ))}
        </div>
      </Row>

      <Row title="Task reminders" hint="Reminders you set on tasks. Off: none are recorded or sent.">
        <Switch checked={s.reminders} onCheckedChange={(v) => save({ reminders: v })} aria-label="Task reminders" />
      </Row>

      <Row title="Browser notifications" hint="Show reminders as system notifications (also when the app is closed, on devices that are turned on below). Off: inside the app only.">
        <Switch checked={s.push} onCheckedChange={(v) => save({ push: v })} aria-label="Browser notifications" disabled={!s.reminders} />
      </Row>

      <Row
        title={
          <span className="flex items-center gap-2">
            This device
            <span className={cn("rounded-full px-2 py-0.5 text-2xs font-medium", device.tone === "good" ? "bg-primary/12 text-brand" : device.tone === "bad" ? "bg-destructive/12 text-destructive" : "bg-muted text-muted-foreground")}>{device.label}</span>
          </span>
        }
        hint={device.hint}
      >
        {support.notifications && permission !== "denied" && (
          deviceOn && permission === "granted" ? (
            <button type="button" disabled={busy === "device"} onClick={() => act("device", disableDevice)} className={BUTTON}>
              {busy === "device" ? <Loader2 className="size-4 animate-spin" /> : <BellOff className="size-4" />} Turn off
            </button>
          ) : (
            <button type="button" disabled={busy === "device"} onClick={() => act("device", enableDevice)} className={cn(BUTTON, "border-transparent bg-primary/12 text-brand hover:bg-primary/20")}>
              {busy === "device" ? <Loader2 className="size-4 animate-spin" /> : <BellRing className="size-4" />} Turn on
            </button>
          )
        )}
      </Row>

      <Row title="Sound" hint="A short chime when a reminder pops up in the app (system notifications use your device's sound).">
        <Switch checked={s.sound} onCheckedChange={(v) => save({ sound: v })} aria-label="Sound" />
      </Row>

      <Row title="Categories" hint="Reminders from switched-off categories are recorded silently.">
        <div className="flex flex-wrap gap-1.5 sm:max-w-72 sm:justify-end">
          {CATEGORIES.map((c) => {
            const on = !s.mutedCategories.includes(c);
            return (
              <button
                key={c}
                type="button"
                aria-pressed={on}
                onClick={() => save({ mutedCategories: on ? [...s.mutedCategories, c] : s.mutedCategories.filter((x) => x !== c) })}
                className={cn("h-7 rounded-full border px-2.5 text-xs transition-colors", on ? "border-primary/50 bg-primary/10 font-medium text-foreground" : "border-border text-muted-foreground line-through hover:bg-muted")}
              >
                {c}
              </button>
            );
          })}
        </div>
      </Row>

      <Row title="Test" hint={<>Sends a test to every device that&apos;s turned on, and adds it to the notification centre. Times use your time zone: {s.timeZone}.</>}>
        <button type="button" disabled={busy === "test"} onClick={() => act("test", sendTest)} className={BUTTON}>
          {busy === "test" ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Send a test
        </button>
      </Row>

      {message && (
        <p role="status" className={cn("px-5 py-3 text-sm sm:px-6", message.error ? "text-destructive" : "text-muted-foreground")}>
          {message.text}
        </p>
      )}
    </div>
  );
}

function Row({ title, hint, children }: { title: ReactNode; hint?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <div className="min-w-0">
        <p className="text-md font-medium">{title}</p>
        {hint && <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

const BUTTON = "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-60";
