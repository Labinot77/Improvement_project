"use client";

import { useEffect, useState } from "react";

/**
 * The current time, updated on every minute boundary and again the moment the app comes back
 * to the foreground (phones pause timers while locked or in the background, so a plain interval
 * can be minutes or hours behind when you return).
 * `null` until mounted, so server-rendered markup never depends on the server's clock or time zone.
 */
export function useNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    let timer = 0;
    const tick = () => {
      setNow(new Date());
      window.clearTimeout(timer);
      timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50); // just after the next whole minute
    };
    const onReturn = () => document.visibilityState === "visible" && tick();
    timer = window.setTimeout(tick, 0);
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("focus", onReturn);
    window.addEventListener("pageshow", onReturn);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("focus", onReturn);
      window.removeEventListener("pageshow", onReturn);
    };
  }, []);
  return now;
}
