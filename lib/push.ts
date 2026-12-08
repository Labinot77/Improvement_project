"use client";

import { VAPID_PUBLIC_KEY } from "@/constants/notifications";

/*
 * Browser notifications on this device: what's supported, the permission, and the push
 * subscription. Permission is only ever requested from a user's click (enablePush), never on load.
 */

export type PushSupport = {
  /** The Notification API exists (system notifications from an open app) */
  notifications: boolean;
  /** Web Push works here (notifications while the app is closed) */
  push: boolean;
  /** iPhone / iPad in the browser: push needs the app added to the Home Screen first */
  needsInstall: boolean;
};

export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return { notifications: false, push: false, needsInstall: false };
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const notifications = "Notification" in window;
  const push = notifications && "serviceWorker" in navigator && "PushManager" in window;
  return { notifications, push, needsInstall: ios && !standalone && !push };
}

export type Permission = NotificationPermission | "unsupported";
export const permission = (): Permission => (typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported");

function keyBytes(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** This device's current push subscription (null when not subscribed or unsupported) */
export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupport().push) return null;
  const reg = await navigator.serviceWorker.getRegistration("/");
  return (await reg?.pushManager.getSubscription()) ?? null;
}

/**
 * Ask for permission (from a click) and subscribe this device. Returns the subscription to save,
 * or why it didn't work.
 */
export async function subscribeThisDevice(): Promise<{ subscription?: PushSubscriptionJSON; permission: Permission; error?: string }> {
  const support = pushSupport();
  if (!support.notifications) return { permission: "unsupported", error: "This browser can't show notifications." };
  const result = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
  if (result !== "granted") return { permission: result };
  if (!support.push) return { permission: result, error: support.needsInstall ? "Add the app to your Home Screen to get notifications while it's closed." : "This browser can't receive notifications while the app is closed." };
  try {
    const reg = await navigator.serviceWorker.ready;
    const existing = await reg.pushManager.getSubscription();
    const sub = existing ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) }));
    return { subscription: sub.toJSON(), permission: result };
  } catch {
    return { permission: result, error: "Couldn't turn on notifications for this device. Try again." };
  }
}

export async function unsubscribeThisDevice(): Promise<string | null> {
  const sub = await currentSubscription();
  if (!sub) return null;
  const endpoint = sub.endpoint;
  await sub.unsubscribe().catch(() => undefined);
  return endpoint;
}

/** A short two-note chime for in-app reminders (best effort: browsers may block audio) */
export function chime() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [880, 1318.5].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f;
      const t = ctx.currentTime + i * 0.14;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.4);
    });
    setTimeout(() => ctx.close().catch(() => undefined), 800);
  } catch {
    // no sound, no problem
  }
}
