"use client";

import { useLinkStatus } from "next/link";
import { cn } from "@/lib/utils";

/**
 * Immediate feedback on the nav item you just clicked or tapped, before the new page has taken
 * over: a soft version of the "current page" highlight (sidebar) or a small pulse under the icon
 * (phone tab bar). Must sit inside the <Link>. Shows nothing when the page is already there,
 * which is most of the time (routes open on their loading screen at once).
 */
export function NavPending({ variant }: { variant: "sidebar" | "tab" }) {
  const { pending } = useLinkStatus();
  if (variant === "sidebar")
    return <span aria-hidden className={cn("pointer-events-none absolute inset-0 -z-10 rounded-lg bg-gradient-nav transition-opacity duration-150", pending ? "opacity-60" : "opacity-0")} />;
  return <span aria-hidden className={cn("absolute -bottom-1.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-brand transition-opacity duration-150", pending ? "animate-pulse opacity-100" : "opacity-0")} />;
}
