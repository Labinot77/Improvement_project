"use client";

import { useSyncExternalStore } from "react";
import type { TradeConfig } from "@/types/trading";

/*
 * Which columns the trade table shows.
 *
 * Every column has a priority and a width it needs. The table fits as many as the space allows,
 * in priority order, so new categories never make it wider than the page; whatever doesn't fit
 * is one tap away in the Columns menu and always in the trade's detail drawer.
 *
 *   Always shown   #, Date, W/L, Result
 *   Then           L/S, your categories in the order you gave them in Trade properties
 *                  (reordering there reorders priority here), Exp RR, SL, Charts
 *
 * Your own choices (kept on this device) override the fitting:
 *   hidden  never shown
 *   pinned  shown even without room (the table then scrolls sideways, # and Date stay put)
 */

export interface Column {
  id: string;
  label: string;
  /** Width it needs to be readable, in px */
  width: number;
  essential?: boolean;
  categoryId?: string;
  multi?: boolean;
}

const ESSENTIAL: Column[] = [
  { id: "seq", label: "#", width: 56, essential: true },
  { id: "date", label: "Date", width: 112, essential: true },
  { id: "outcome", label: "W/L", width: 64, essential: true },
  { id: "result", label: "Result", width: 84, essential: true },
];
const NOTES_WIDTH = 44; // the little notes icon at the end

/** All columns in display order, plus the order they're dropped in when space runs out */
export function tableColumns(config: TradeConfig, usedOptionIds: Set<string>) {
  const categories: Column[] = config.categories
    .filter((c) => !c.archived || config.options.some((o) => o.categoryId === c.id && usedOptionIds.has(o.id)))
    .map((c) => ({ id: `c:${c.id}`, label: c.name, width: c.multi ? 200 : 140, categoryId: c.id, multi: c.multi }));
  const side: Column = { id: "side", label: "L/S", width: 56 };
  const exp: Column = { id: "exp", label: "Exp RR", width: 80 };
  const sl: Column = { id: "sl", label: "SL", width: 68 };
  const charts: Column = { id: "charts", label: "Charts", width: 120 };
  return {
    display: [...ESSENTIAL, side, exp, sl, ...categories, charts],
    priority: [side, ...categories, exp, sl, charts],
  };
}

/* ------------------------------- Saved choices ------------------------------- */

export type ColumnPrefs = { hidden: string[]; pinned: string[] };
const KEY = "trading.table.columns";
const EVENT = "trading-columns-changed";
const EMPTY = "{}";

function read(): string {
  try {
    return window.localStorage.getItem(KEY) ?? EMPTY;
  } catch {
    return EMPTY; // storage blocked: choices just aren't remembered
  }
}

export function useColumnPrefs(): [ColumnPrefs, (p: ColumnPrefs) => void] {
  const raw = useSyncExternalStore(
    (cb) => {
      window.addEventListener(EVENT, cb);
      window.addEventListener("storage", cb);
      return () => {
        window.removeEventListener(EVENT, cb);
        window.removeEventListener("storage", cb);
      };
    },
    read,
    () => EMPTY,
  );
  let prefs: ColumnPrefs = { hidden: [], pinned: [] };
  try {
    const p = JSON.parse(raw) as Partial<ColumnPrefs>;
    prefs = { hidden: Array.isArray(p.hidden) ? p.hidden : [], pinned: Array.isArray(p.pinned) ? p.pinned : [] };
  } catch {
    // unreadable: defaults
  }
  const save = (p: ColumnPrefs) => {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(p));
    } catch {
      // not remembered, but still applied below through the event
    }
    window.dispatchEvent(new Event(EVENT));
  };
  return [prefs, save];
}

/* ----------------------------------- Fitting ----------------------------------- */

/** Which columns to show in `available` px, and which were left out for lack of room */
export function fitColumns(cols: ReturnType<typeof tableColumns>, prefs: ColumnPrefs, available: number) {
  const hidden = new Set(prefs.hidden);
  const pinned = new Set(prefs.pinned);
  let used = NOTES_WIDTH + ESSENTIAL.reduce((a, c) => a + c.width, 0);
  const show = new Set<string>(ESSENTIAL.map((c) => c.id));
  // Pinned first (they're shown no matter what), then the rest in priority order while they fit
  for (const c of cols.priority) {
    if (pinned.has(c.id) && !hidden.has(c.id)) {
      show.add(c.id);
      used += c.width;
    }
  }
  const noRoom: string[] = [];
  for (const c of cols.priority) {
    if (show.has(c.id) || hidden.has(c.id)) continue;
    if (used + c.width <= available) {
      show.add(c.id);
      used += c.width;
    } else noRoom.push(c.id);
  }
  return { visible: cols.display.filter((c) => show.has(c.id)), noRoom: new Set(noRoom), width: used };
}
