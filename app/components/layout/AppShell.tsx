"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { WifiOff } from "lucide-react";
import { toast } from "@/lib/toast";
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
      toast.success("Back online", { description: "Your data is up to date again." });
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
