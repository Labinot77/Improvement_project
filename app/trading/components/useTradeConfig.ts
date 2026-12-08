"use client";

import { useEffect, useSyncExternalStore } from "react";
import { loadTradeConfig } from "@/app/trading/actions/main";
import type { TradeConfig, TradeWorkspace } from "@/types/trading";

/*
 * The user's trade categories and options, shared by everything that needs them: the trade
 * form (from the Trading page's New trade button or the global Create action), and the Trade
 * properties drawers.
 *
 *   The Trading page puts the data it already loaded here (useShareTradeConfig), so a form opened
 *   while you're on it, by either entry point, opens straight away with no request.
 *   Opened anywhere else with nothing loaded yet, it's fetched once; a fetch already under way
 *   is reused rather than started again.
 *   Any change to a category or option (notifyTradeConfigChanged) loads it again for everyone,
 *   so nothing keeps showing the old list.
 */

type State = { config: TradeConfig | null; error: string | null };

let state: State = { config: null, error: null };
let inFlight: Promise<void> | null = null;
let version = 0; // ignores a slower, older response that lands after a newer one
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  listeners.forEach((l) => l());
}

function load() {
  const mine = ++version;
  inFlight = loadTradeConfig()
    .then((r) => {
      if (mine === version) set({ config: r.config ?? state.config, error: r.error ?? null });
    })
    .catch(() => {
      if (mine === version) set({ ...state, error: "Couldn't load your trade properties." });
    })
    .finally(() => {
      if (mine === version) inFlight = null;
    });
  return inFlight;
}

/** Categories or options changed: load them again for every open form and drawer */
export function notifyTradeConfigChanged() {
  void load();
}

/** The Trading page shares the config it rendered with, so forms opened there need no request */
export function useShareTradeConfig(config: TradeConfig | null) {
  useEffect(() => {
    if (!config) return;
    version++; // fresher than any request still under way
    inFlight = null;
    set({ config, error: null });
  }, [config]);
}

export function useTradeConfig(): State {
  const current = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
  useEffect(() => {
    if (!state.config && !inFlight) void load();
  }, []);
  return current;
}

/*
 * The user's workspaces (for the switcher and the workspace drawers). The Trading page shares the
 * list it rendered; every change refreshes the page, which shares the new list.
 */
let workspaces: TradeWorkspace[] = [];
const workspaceListeners = new Set<() => void>();

export function useShareWorkspaces(list: TradeWorkspace[]) {
  useEffect(() => {
    workspaces = list;
    workspaceListeners.forEach((l) => l());
  }, [list]);
}

export function useWorkspaces(): TradeWorkspace[] {
  return useSyncExternalStore(
    (l) => {
      workspaceListeners.add(l);
      return () => workspaceListeners.delete(l);
    },
    () => workspaces,
    () => workspaces,
  );
}
