"use server";

import { CATEGORIES } from "@/constants/progress/template";
import * as store from "@/app/notifications/store";
import type { NotificationSettings, NotificationState } from "@/types/notifications";

/*
 * Notification actions. None of them revalidates pages: the notification centre lives in a
 * client provider that keeps its own state, so these stay cheap enough to run every minute.
 */

type Result = { error?: string };
const UUID = /^[0-9a-f-]{36}$/i;
const ids = (list: unknown) => (Array.isArray(list) ? list.filter((x): x is string => typeof x === "string" && UUID.test(x)).slice(0, 200) : []);
const zone = (tz: unknown) => {
  if (typeof tz !== "string" || tz.length > 64) return undefined;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return tz;
  } catch {
    return undefined;
  }
};
const fail = (err: unknown, fallback: string) => ({ error: err instanceof Error ? err.message : fallback });

/** Record due reminders (once each) and return the centre. Also keeps the time zone current. */
export async function syncNotifications(timeZone?: string): Promise<Result & { state?: NotificationState }> {
  try {
    return { state: await store.sync(zone(timeZone)) };
  } catch (err) {
    return fail(err, "Couldn't load notifications.");
  }
}

export async function markNotificationsShown(list: string[], channel: "in_app" | "system"): Promise<Result> {
  const clean = ids(list);
  if (!clean.length) return {};
  try {
    await store.markShown(clean, channel === "system" ? "system" : "in_app");
    return {};
  } catch (err) {
    return fail(err, "Couldn't update notifications.");
  }
}

export async function markNotificationsRead(list: string[] | "all", read = true): Promise<Result> {
  try {
    await store.setRead(list === "all" ? "all" : ids(list), !!read);
    return {};
  } catch (err) {
    return fail(err, "Couldn't update notifications.");
  }
}

export async function dismissNotifications(list: string[] | "all"): Promise<Result> {
  try {
    await store.dismiss(list === "all" ? "all" : ids(list));
    return {};
  } catch (err) {
    return fail(err, "Couldn't clear notifications.");
  }
}

export async function updateNotificationSettings(patch: Partial<NotificationSettings>): Promise<Result> {
  const clean: Partial<NotificationSettings> = {};
  for (const k of ["enabled", "reminders", "push", "sound"] as const) if (typeof patch[k] === "boolean") clean[k] = patch[k];
  if (Array.isArray(patch.mutedCategories)) clean.mutedCategories = patch.mutedCategories.filter((c) => (CATEGORIES as readonly string[]).includes(c));
  if (patch.timeZone !== undefined) {
    const tz = zone(patch.timeZone);
    if (!tz) return { error: "Unknown time zone." };
    clean.timeZone = tz;
  }
  try {
    await store.updateSettings(clean);
    return {};
  } catch (err) {
    return fail(err, "Couldn't save the settings.");
  }
}

/** Save this device's push subscription (its public keys; nothing secret) */
export async function savePushSubscription(sub: { endpoint: string; keys: { p256dh: string; auth: string } }, userAgent?: string): Promise<Result> {
  if (!sub || typeof sub.endpoint !== "string" || !/^https:\/\//.test(sub.endpoint) || sub.endpoint.length > 1000) return { error: "That subscription isn't valid." };
  if (typeof sub.keys?.p256dh !== "string" || typeof sub.keys?.auth !== "string" || sub.keys.p256dh.length > 200 || sub.keys.auth.length > 100) return { error: "That subscription isn't valid." };
  try {
    await store.savePushSubscription({ endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, userAgent: typeof userAgent === "string" ? userAgent.slice(0, 400) : null });
    return {};
  } catch (err) {
    return fail(err, "Couldn't turn on notifications for this device.");
  }
}

export async function removePushSubscription(endpoint: string): Promise<Result> {
  if (typeof endpoint !== "string" || endpoint.length > 1000) return {};
  try {
    await store.removePushSubscription(endpoint);
    return {};
  } catch (err) {
    return fail(err, "Couldn't turn off notifications for this device.");
  }
}

export async function sendTestNotification(): Promise<Result & { sent?: number; devices?: number; pushError?: string | null }> {
  try {
    return await store.sendTest();
  } catch (err) {
    return fail(err, "Couldn't send a test.");
  }
}
