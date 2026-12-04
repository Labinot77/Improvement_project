"use client";

import { useSyncExternalStore } from "react";

/*
 * How much motion the app uses, chosen in Settings and stored in this browser.
 *  - auto:    follow the device's "reduce motion" accessibility setting (default)
 *  - reduced: fades and instant feedback only; no sliding, scaling, springs or looping effects
 *  - full:    every animation, even if the device asks for less
 * The effective value is written to <html data-motion="reduce|full"> (CSS) and fed to
 * Motion's <MotionConfig> (JS animations), so both follow the same switch.
 */
export type MotionPref = "auto" | "reduced" | "full";

export const MOTION_KEY = "motion";
const QUERY = "(prefers-reduced-motion: reduce)";
const EVENT = "motion-pref-change";

export function readMotionPref(): MotionPref {
  try {
    const v = localStorage.getItem(MOTION_KEY);
    return v === "reduced" || v === "full" ? v : "auto";
  } catch {
    return "auto";
  }
}

/** True when animations should be reduced, given the preference */
export function isReduced(pref: MotionPref) {
  return pref === "reduced" || (pref === "auto" && window.matchMedia(QUERY).matches);
}

function apply() {
  document.documentElement.dataset.motion = isReduced(readMotionPref()) ? "reduce" : "full";
}

export function setMotionPref(pref: MotionPref) {
  try {
    if (pref === "auto") localStorage.removeItem(MOTION_KEY);
    else localStorage.setItem(MOTION_KEY, pref);
  } catch {
    /* private mode: applies for this visit only */
  }
  apply();
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  const mq = window.matchMedia(QUERY);
  const onChange = () => {
    apply();
    cb();
  };
  mq.addEventListener("change", onChange);
  window.addEventListener(EVENT, cb);
  // Other tabs
  const onStorage = (e: StorageEvent) => e.key === MOTION_KEY && onChange();
  window.addEventListener("storage", onStorage);
  return () => {
    mq.removeEventListener("change", onChange);
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** The stored choice (auto / reduced / full) */
export function useMotionPref(): MotionPref {
  return useSyncExternalStore(subscribe, readMotionPref, () => "auto");
}

/** Whether motion is reduced right now (choice + device setting) */
export function useReducedMotionPref(): boolean {
  return useSyncExternalStore(subscribe, () => isReduced(readMotionPref()), () => false);
}

/** Inline script for <head>: sets data-motion before the first paint (no flash of animation) */
export const MOTION_SCRIPT = `try{var p=localStorage.getItem("${MOTION_KEY}");document.documentElement.dataset.motion=p==="reduced"||(p!=="full"&&matchMedia("${QUERY}").matches)?"reduce":"full"}catch(e){}`;
