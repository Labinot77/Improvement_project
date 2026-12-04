"use client";

import { useEffect, useState } from "react";
import { loadTradeConfig } from "@/app/trading/actions/main";
import type { TradeConfig } from "@/types/trading";

/*
 * Trade forms and the Trade properties manager can open from anywhere (the Create button, the
 * trading page, each other). They share the user's categories through this hook: it starts from
 * what the caller already has (if anything), loads it otherwise, and reloads whenever any of them
 * changes a category or option.
 */

const CHANGED = "trade-config-changed";

/** Tell every open trade form / manager that categories or options changed */
export function notifyTradeConfigChanged() {
  window.dispatchEvent(new Event(CHANGED));
}

export function useTradeConfig(initial?: TradeConfig): { config: TradeConfig | null; error: string | null } {
  const [config, setConfig] = useState<TradeConfig | null>(initial ?? null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    const load = () =>
      loadTradeConfig()
        .then((r) => {
          if (!live) return;
          if (r.config) setConfig(r.config);
          setError(r.error ?? null);
        })
        .catch(() => live && setError("Couldn't reach the server."));
    if (!initial) load();
    window.addEventListener(CHANGED, load);
    return () => {
      live = false;
      window.removeEventListener(CHANGED, load);
    };
  }, [initial]);
  return { config, error };
}
