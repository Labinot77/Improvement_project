"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/*
 * Stale-while-revalidate for pages. Each page renders <Fresh /> (Fresh.tsx), which passes a new
 * id every time the server renders it. When a page is shown again from the browser's short-lived
 * copy (next.config staleTimes), its id is one this tab has already seen: the page is on screen
 * at once, and this refreshes it in the background. The refresh is a transition, so what's on
 * screen stays until the fresh version replaces it in place (no placeholders, no jump). A page
 * the server has just rendered (a new id) needs no refresh.
 */
const seen = new Set<string>();

export function Revalidate({ id }: { id: string }) {
  const router = useRouter();
  useEffect(() => {
    if (seen.has(id)) router.refresh();
    else seen.add(id);
  }, [id, router]);
  return null;
}
