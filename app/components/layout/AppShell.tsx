"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { WifiOff } from "lucide-react";
import { SPRING } from "@/lib/motion";

function subscribe(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

/**
 * Shows when the device loses its connection. Nothing is queued offline (saves need the
 * server), so the banner says so; when the connection returns the page re-fetches fresh data.
 */
export function OfflineBanner() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  const router = useRouter();
  const wasOffline = useRef(false);

  useEffect(() => {
    if (!online) {
      wasOffline.current = true;
    } else if (wasOffline.current) {
      wasOffline.current = false;
      router.refresh();
    }
  }, [online, router]);

  return (
    <AnimatePresence initial={false}>
      {!online && (
        <motion.div
          role="status"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={SPRING}
          className="sticky top-[env(safe-area-inset-top)] z-10 overflow-hidden md:top-14"
        >
          <p className="flex items-center justify-center gap-2 border-b border-border bg-muted px-4 py-2 text-center text-xs text-muted-foreground">
            <WifiOff className="size-3.5 shrink-0" />
            You&apos;re offline. Changes can&apos;t be saved until you reconnect.
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Registers the service worker (production only). It only provides an offline page; it never caches your data. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Not critical: the app works the same without it
    });
  }, []);
  return null;
}

/**
 * Keeps a `tz` cookie with this device's time zone, so pages rendered on the server know your
 * "today" (the server runs in UTC). Set again only when it changes, e.g. after travelling.
 */
export function TimeZoneCookie() {
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!tz || document.cookie.split("; ").includes(`tz=${encodeURIComponent(tz)}`)) return;
    document.cookie = `tz=${encodeURIComponent(tz)}; path=/; max-age=31536000; samesite=lax`;
  }, []);
  return null;
}

/**
 * No browser right-click menu (Back, Reload, Inspect…), so the app feels like a desktop app.
 * It stays where it's useful: in text fields (paste, spelling), on selected text (copy),
 * and inside anything marked data-native-menu. Long-press on phones is untouched.
 * Developers can still open DevTools with F12 / Ctrl+Shift+I.
 */
export function NoContextMenu() {
  useEffect(() => {
    const onMenu = (e: MouseEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      if (el?.closest("input, textarea, select, [contenteditable=''], [contenteditable='true'], [data-native-menu]")) return;
      const selected = window.getSelection();
      if (selected && !selected.isCollapsed && selected.toString().trim()) return;
      e.preventDefault();
    };
    document.addEventListener("contextmenu", onMenu);
    return () => document.removeEventListener("contextmenu", onMenu);
  }, []);
  return null;
}

/**
 * iOS Safari ignores the viewport's zoom settings, so pinch gestures are stopped here
 * (Safari's gesture events, and any two-finger move). One-finger scrolling, taps, sliders
 * and drawer swipes are untouched. Does nothing on devices without touch.
 */
export function NoZoom() {
  useEffect(() => {
    if (!window.matchMedia("(pointer: coarse)").matches) return;
    const stop = (e: Event) => e.preventDefault();
    const pinch = (e: TouchEvent) => {
      if (e.touches.length > 1) e.preventDefault();
    };
    document.addEventListener("gesturestart", stop);
    document.addEventListener("gesturechange", stop);
    document.addEventListener("touchmove", pinch, { passive: false });
    return () => {
      document.removeEventListener("gesturestart", stop);
      document.removeEventListener("gesturechange", stop);
      document.removeEventListener("touchmove", pinch);
    };
  }, []);
  return null;
}
