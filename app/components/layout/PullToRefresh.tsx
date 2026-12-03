"use client";

import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

const TRIGGER = 70; // px of pull (after resistance) that triggers a refresh
const MAX = 96;

/**
 * Pull down at the top of a page to re-fetch it, like a native app.
 * Only in the installed (Home Screen) app on touch screens: browsers already have their own.
 * Pulls that start inside a sheet or dialog are ignored. Moves only a small indicator
 * (no re-renders while dragging), so scrolling stays smooth.
 */
export function PullToRefresh() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const indicator = useRef<HTMLDivElement>(null);
  const icon = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (!standalone || !window.matchMedia("(pointer: coarse)").matches) return;

    let startY = 0;
    let pull = 0;
    let tracking = false;

    const set = (px: number, animate: boolean) => {
      const el = indicator.current;
      if (!el) return;
      el.style.transition = animate ? "transform 300ms cubic-bezier(0.22,1,0.36,1), opacity 200ms" : "none";
      el.style.transform = `translate3d(-50%, ${px - 44}px, 0)`;
      el.style.opacity = px > 8 ? String(Math.min(1, px / TRIGGER)) : "0";
      if (icon.current) icon.current.style.transform = `rotate(${(px / TRIGGER) * 270}deg)`;
    };

    const onStart = (e: TouchEvent) => {
      const target = e.target as HTMLElement;
      if (window.scrollY > 0 || e.touches.length > 1 || target.closest("[data-vaul-drawer], [role=dialog], [role=alertdialog], input, textarea")) return;
      tracking = true;
      startY = e.touches[0].clientY;
      pull = 0;
    };
    const onMove = (e: TouchEvent) => {
      if (!tracking) return;
      const dy = e.touches[0].clientY - startY;
      if (dy <= 0 || window.scrollY > 0) {
        pull = 0;
        set(0, false);
        return;
      }
      pull = Math.min(MAX, dy * 0.5); // resistance, like iOS
      set(pull, false);
    };
    const onEnd = () => {
      if (!tracking) return;
      tracking = false;
      if (pull >= TRIGGER) {
        set(56, true);
        navigator.vibrate?.(8);
        startTransition(() => router.refresh());
      } else {
        set(0, true);
      }
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [router]);

  // Refresh finished: tuck the indicator away
  useEffect(() => {
    const el = indicator.current;
    if (!pending && el && el.style.opacity !== "0" && el.style.opacity !== "") {
      el.style.transition = "transform 300ms cubic-bezier(0.22,1,0.36,1), opacity 200ms";
      el.style.transform = "translate3d(-50%, -44px, 0)";
      el.style.opacity = "0";
    }
  }, [pending]);

  return (
    <div
      ref={indicator}
      aria-hidden
      className="pointer-events-none fixed left-1/2 top-[calc(3.5rem+env(safe-area-inset-top))] z-20 grid size-9 place-items-center rounded-full border border-border bg-card text-muted-foreground opacity-0 shadow-pop md:hidden"
      style={{ transform: "translate3d(-50%, -44px, 0)" }}
    >
      <RefreshCw ref={icon} className={`size-4 ${pending ? "animate-spin" : ""}`} />
    </div>
  );
}
