"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/*
 * A thin bar at the top while a page is on its way, for any link in the app (nav, cards, the
 * More sheet). Most pages open on their loading screen at once, so it rarely shows: it appears
 * only if nothing has changed 150 ms after the click (so fast navigations never flash it) and
 * goes away the moment the new page is on screen. Indeterminate: it doesn't pretend to know
 * how far along the load is. With reduced motion it's a still bar.
 */
const SHOW_AFTER_MS = 150;
const GIVE_UP_MS = 12000;

export function NavProgress() {
  const pathname = usePathname();
  // The page the slow navigation started from: the bar shows only while that page is still on
  // screen, so it disappears by itself the moment the new page arrives
  const [waitingOn, setWaitingOn] = useState<string | null>(null);
  const visible = waitingOn !== null && waitingOn === pathname;
  const timers = useRef<number[]>([]);

  const stop = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setWaitingOn(null);
  };

  // Once a new page is on screen, forget the wait (so coming back to that page doesn't show the bar)
  useEffect(() => {
    const t = window.setTimeout(stop, 0);
    return () => clearTimeout(t);
  }, [pathname]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      // Only page changes inside the app (same-page links and query changes have their own feedback)
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      stop();
      const from = location.pathname;
      timers.current.push(window.setTimeout(() => setWaitingOn(from), SHOW_AFTER_MS), window.setTimeout(stop, GIVE_UP_MS));
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return (
    <div aria-hidden className={cn("pointer-events-none fixed inset-x-0 top-[env(safe-area-inset-top)] z-[70] h-0.5 overflow-hidden transition-opacity duration-200", visible ? "opacity-100" : "opacity-0")}>
      {visible && <span className="nav-progress absolute inset-y-0 w-1/3 rounded-full bg-gradient-progress" />}
    </div>
  );
}
