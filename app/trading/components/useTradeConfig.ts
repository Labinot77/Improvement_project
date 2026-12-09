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
 *
 * Several places hand in copies (this store's own reloads, the Trading page, the calendar), and
 * they can arrive in any order. Each copy carries the server time it was read (loadedAt), and
 * each save the server time it happened (savedAt), so the store only ever moves forward: an
 * older copy never replaces a newer one, and no copy read before your last change is shown.
 */

type State = { config: TradeConfig | null; error: string | null };

let state: State = { config: null, error: null };
let inFlight: Promise<void> | null = null;
let savedAt = 0; // server time of the last change made here
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  listeners.forEach((l) => l());
}

/** Is this copy at least as new as what's shown, and read after the last change? */
function fresh(config: TradeConfig) {
  if (config.loadedAt < savedAt) return false;
  const shown = state.config;
  // Another workspace (switched): always take it
  return !shown || shown.workspace.id !== config.workspace.id || config.loadedAt >= shown.loadedAt;
}

function offer(config: TradeConfig) {
  if (fresh(config)) set({ config, error: null });
}

function load() {
  const request = loadTradeConfig()
    .then((r) => {
      if (r.config) offer(r.config);
      else if (!state.config) set({ ...state, error: r.error ?? "Couldn't load your trade properties." });
    })
    .catch(() => {
      if (!state.config) set({ ...state, error: "Couldn't load your trade properties." });
    })
    .finally(() => {
      if (inFlight === request) inFlight = null;
    });
  inFlight = request;
  return request;
}

/**
 * Categories or options changed: load them again for every open form and drawer. `at` is the
 * server time of the change (from the action), so copies read before it are never shown again.
 */
export function notifyTradeConfigChanged(at?: number) {
  if (at && at > savedAt) savedAt = at;
  void load();
}

/** The Trading page (and calendar) share the config they rendered, so forms opened there need no request */
export function useShareTradeConfig(config: TradeConfig | null) {
  useEffect(() => {
    if (config) offer(config);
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
