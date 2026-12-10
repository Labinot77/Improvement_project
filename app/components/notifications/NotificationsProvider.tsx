"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/lib/toast";
import { chime, currentSubscription, permission as readPermission, pushSupport, subscribeThisDevice, unsubscribeThisDevice, type Permission, type PushSupport } from "@/lib/push";
import { reminderNotificationOptions } from "@/lib/reminderNotification";
import { FRESH_MS, SYNC_MS } from "@/constants/notifications";
import {
  dismissNotifications,
  markNotificationsRead,
  markNotificationsShown,
  removePushSubscription,
  savePushSubscription,
  sendTestNotification,
  syncNotifications,
  updateNotificationSettings,
} from "@/app/notifications/actions";
import type { AppNotification, NotificationSettings, NotificationState } from "@/types/notifications";

/*
 * Notifications while the app is open, in every tab.
 *
 * - Every minute (and right when the next reminder is due, and on focus / reconnect) the app asks
 *   the server to record due reminders (claim_due_reminders: once each, ever) and gets the
 *   notification centre back.
 * - A reminder that just came due is shown once, by the first open app to see it: in the app
 *   (pop-up + optional sound) when it's in view, or as a system notification when it's in the
 *   background. Once delivered anywhere it isn't shown again on another device or browser.
 *   Reminders the scheduler is pushing (channel "push") are left to the push, so nothing shows
 *   twice. Tabs agree through a lock and a shared list in localStorage.
 * - Muted: the server records them as muted; nothing pops up here.
 * - Too late (more than FRESH_MS): it waits in the centre as missed, without a pop-up.
 */

type Ctx = {
  state: NotificationState | null;
  /** The first sync has finished: until then `state` is null because it hasn't loaded, not because you're signed out */
  ready: boolean;
  unread: number;
  support: PushSupport;
  permission: Permission;
  /** This device has a push subscription */
  deviceOn: boolean;
  refresh: () => Promise<void>;
  markRead: (ids: string[] | "all", read?: boolean) => void;
  dismiss: (ids: string[] | "all") => void;
  updateSettings: (patch: Partial<NotificationSettings>) => Promise<string | null>;
  /** From a click only: asks for permission and subscribes this device. Returns an error message, if any. */
  enableDevice: () => Promise<string | null>;
  disableDevice: () => Promise<void>;
  sendTest: () => Promise<string>;
};

const NotificationsContext = createContext<Ctx | null>(null);

export function useNotifications() {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error("useNotifications must be used inside NotificationsProvider");
  return ctx;
}

const SHOWN_KEY = "notifications.shown";

// What this browser can do (fixed for the page's life) and its notification permission
const NO_SUPPORT: PushSupport = { notifications: false, push: false, needsInstall: false };
let supportCache: PushSupport | null = null;
const getSupport = () => (supportCache ??= pushSupport());
const staticStore = () => () => {};
function watchPermission(onChange: () => void) {
  let status: PermissionStatus | null = null;
  navigator.permissions
    ?.query({ name: "notifications" as PermissionName })
    .then((s) => {
      status = s;
      s.addEventListener("change", onChange);
    })
    .catch(() => undefined);
  return () => status?.removeEventListener("change", onChange);
}
const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Claim the right to show these here (one browser tab gets each, once) */
async function claimToShow(ids: string[]): Promise<string[]> {
  const run = () => {
    let shown: string[] = [];
    try {
      shown = JSON.parse(localStorage.getItem(SHOWN_KEY) ?? "[]");
    } catch {}
    const fresh = ids.filter((id) => !shown.includes(id));
    try {
      localStorage.setItem(SHOWN_KEY, JSON.stringify([...shown, ...fresh].slice(-300)));
    } catch {}
    return fresh;
  };
  if (navigator.locks?.request) return navigator.locks.request("notifications-shown", run);
  return run();
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<NotificationState | null>(null);
  const [ready, setReady] = useState(false);
  const support = useSyncExternalStore(staticStore, getSupport, () => NO_SUPPORT);
  const perm = useSyncExternalStore(watchPermission, readPermission, () => "unsupported" as Permission);
  // Re-read the permission after asking (not every browser reports the change)
  const [, setAsked] = useState(0);
  const [deviceOn, setDeviceOn] = useState(false);
  const signedOut = useRef(false);
  const syncing = useRef<Promise<void> | null>(null);
  const deviceOnRef = useRef(false);
  /** Pushes the service worker handed to the app instead of showing them (the app was in front) */
  const handedOver = useRef(new Set<string>());

  /** Show what just came due, once, the right way for where the app is */
  const deliver = useCallback(
    async (s: NotificationState) => {
      const now = Date.now();
      const due = s.items.filter(
        (n) => !n.readAt && (n.status === "pending" || n.status === "delivered") && now - Date.parse(n.fireAt) < FRESH_MS && (n.kind === "test" || s.settings.enabled),
      );
      if (!due.length) return;
      const visible = document.visibilityState === "visible";
      // Only what nothing has delivered yet; a push only when the service worker handed it to the
      // app in front. Shown already elsewhere (another device or browser): it waits in the centre.
      const ours = due.filter((n) => (n.channel === "push" ? handedOver.current.has(n.id) : n.status === "pending"));
      const mine = await claimToShow(ours.map((n) => n.id));
      const list = ours.filter((n) => mine.includes(n.id));
      if (!list.length) return;

      if (visible) {
        for (const n of list) toast.reminder(n.title, { id: n.id, description: n.body, onOpen: () => open(n) });
        if (s.settings.sound) chime();
        void markNotificationsShown(list.filter((n) => n.status === "pending").map((n) => n.id), "in_app");
      } else if (readPermission() === "granted" && s.settings.push) {
        const reg = await navigator.serviceWorker?.getRegistration("/");
        for (const n of list) await reg?.showNotification(n.title, reminderNotificationOptions(n, s.settings.sound));
        void markNotificationsShown(list.filter((n) => n.status === "pending").map((n) => n.id), "system");
      }
      // Hidden without permission: it waits in the centre (unread)

      function open(n: AppNotification) {
        void markNotificationsRead([n.id]);
        router.push(n.url);
      }
    },
    [router],
  );

  const refresh = useCallback(async () => {
    if (syncing.current) return syncing.current;
    syncing.current = (async () => {
      const res = await syncNotifications(timeZone()).catch(() => ({ error: "offline", state: undefined }));
      if (res.state) {
        signedOut.current = false;
        setState(res.state);
        await deliver(res.state);
      } else if (res.error === "Not signed in") {
        // Signed out (or a hiccup): ask once more before clearing the bell and the centre
        const again = await syncNotifications(timeZone()).catch(() => ({ error: "offline", state: undefined }));
        if (again.state) {
          setState(again.state);
          await deliver(again.state);
        } else if (again.error === "Not signed in") {
          signedOut.current = true;
          setState(null);
        }
      }
    })().finally(() => {
      syncing.current = null;
      setReady(true);
    });
    return syncing.current;
  }, [deliver]);

  // Is this device subscribed? (client only)
  useEffect(() => {
    void currentSubscription().then((sub) => {
      deviceOnRef.current = !!sub;
      setDeviceOn(!!sub);
      // Keep the server's copy of this device current (e.g. the browser renewed it)
      if (sub) void savePushSubscription(sub.toJSON() as Parameters<typeof savePushSubscription>[0], navigator.userAgent);
    });
  }, []);

  // When to check: now, every minute while in view, on focus / reconnect, when a push arrives,
  // and exactly when the next reminder is due
  useEffect(() => {
    // Opened from a notification (?n=<id>): it's been seen
    const params = new URLSearchParams(location.search);
    const seen = params.get("n");
    if (seen) {
      void markNotificationsRead([seen]);
      params.delete("n");
      history.replaceState(history.state, "", `${location.pathname}${params.size ? `?${params}` : ""}`);
    }
    void refresh();
    const tick = window.setInterval(() => document.visibilityState === "visible" && !signedOut.current && void refresh(), SYNC_MS);
    const wake = () => document.visibilityState === "visible" && void refresh();
    const fromWorker = (e: MessageEvent) => {
      // A tapped notification, with the app already open: go there
      if (e.data?.type === "open" && typeof e.data.url === "string" && e.data.url.startsWith("/")) {
        const url = new URL(e.data.url, location.origin);
        const id = url.searchParams.get("n");
        url.searchParams.delete("n");
        if (id) void markNotificationsRead([id]);
        router.push(url.pathname + url.search);
        return;
      }
      // "Mark done" on a notification completed a task: show it everywhere
      if (e.data?.type === "task-done") {
        window.dispatchEvent(new Event("tasks-changed"));
        router.refresh();
        return;
      }
      if (e.data?.type !== "notification") return;
      if (typeof e.data.id === "string" && e.data.handedOver) handedOver.current.add(e.data.id);
      void refresh();
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("focus", wake);
    window.addEventListener("online", wake);
    window.addEventListener("tasks-changed", wake);
    navigator.serviceWorker?.addEventListener("message", fromWorker);
    return () => {
      window.clearInterval(tick);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("focus", wake);
      window.removeEventListener("online", wake);
      window.removeEventListener("tasks-changed", wake);
      navigator.serviceWorker?.removeEventListener("message", fromWorker);
    };
  }, [refresh, router]);

  const next = state?.upcoming[0]?.fireAt;
  useEffect(() => {
    if (!next) return;
    const wait = Date.parse(next) - Date.now() + 1500;
    if (wait < 0 || wait > 60 * 60_000) return;
    const t = window.setTimeout(() => void refresh(), wait);
    return () => window.clearTimeout(t);
  }, [next, refresh]);

  const markRead = useCallback((ids: string[] | "all", read = true) => {
    const stamp = read ? new Date().toISOString() : null;
    setState((s) => (s ? withItems(s, s.items.map((n) => (ids === "all" || ids.includes(n.id) ? { ...n, readAt: stamp } : n))) : s));
    void markNotificationsRead(ids, read).then((r) => r.error && toast.error(r.error));
  }, []);

  const dismiss = useCallback((ids: string[] | "all") => {
    setState((s) => (s ? withItems(s, ids === "all" ? [] : s.items.filter((n) => !ids.includes(n.id))) : s));
    void dismissNotifications(ids).then((r) => r.error && toast.error(r.error));
  }, []);

  const updateSettings = useCallback(
    async (patch: Partial<NotificationSettings>) => {
      setState((s) => (s ? { ...s, settings: { ...s.settings, ...patch } } : s));
      const res = await updateNotificationSettings(patch).catch(() => ({ error: "Couldn't reach the server." }));
      if (res.error) {
        await refresh();
        return res.error;
      }
      return null;
    },
    [refresh],
  );

  const enableDevice = useCallback(async () => {
    const res = await subscribeThisDevice();
    setAsked((n) => n + 1);
    if (!res.subscription) return res.error ?? (res.permission === "denied" ? "Notifications are blocked for this site." : null);
    const saved = await savePushSubscription(res.subscription as Parameters<typeof savePushSubscription>[0], navigator.userAgent).catch(() => ({ error: "Couldn't reach the server." }));
    if (saved.error) return saved.error;
    deviceOnRef.current = true;
    setDeviceOn(true);
    if (state && !state.settings.push) await updateSettings({ push: true });
    await refresh();
    return null;
  }, [refresh, state, updateSettings]);

  const disableDevice = useCallback(async () => {
    const endpoint = await unsubscribeThisDevice();
    if (endpoint) await removePushSubscription(endpoint);
    deviceOnRef.current = false;
    setDeviceOn(false);
    await refresh();
  }, [refresh]);

  const sendTest = useCallback(async () => {
    const res = await sendTestNotification().catch(() => ({ error: "Couldn't reach the server." }) as Awaited<ReturnType<typeof sendTestNotification>>);
    await refresh();
    if (res.error) return res.error;
    if (res.pushError) return res.pushError;
    return res.sent ? `Sent to ${res.sent} device${res.sent === 1 ? "" : "s"}.` : "Shown in the app. Turn on notifications for this device to get them while the app is closed.";
  }, [refresh]);

  const value = useMemo<Ctx>(
    () => ({ state, ready, unread: state?.unread ?? 0, support, permission: perm, deviceOn, refresh, markRead, dismiss, updateSettings, enableDevice, disableDevice, sendTest }),
    [state, ready, support, perm, deviceOn, refresh, markRead, dismiss, updateSettings, enableDevice, disableDevice, sendTest],
  );
  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

const withItems = (s: NotificationState, items: AppNotification[]): NotificationState => ({ ...s, items, unread: items.filter((n) => !n.readAt).length });
