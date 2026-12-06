"use client";

import { useEffect } from "react";
import { animate } from "motion/react";
import { APP_NAME } from "@/constants/Sidebar";

/**
 * The installed app's launch screen (styles in app/launch.css). It's part of the first HTML,
 * so it's on screen before any script runs, picking up exactly where the iOS launch image
 * leaves off. Hidden unless LAUNCH_SCRIPT (lib/launch.ts) marked this load as a launch.
 */
export function LaunchScreen() {
  useLaunchGate();
  return (
    <div id="launch-screen" className="launch">
      <div className="launch-logo">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M5 13.5 9.5 18 19 7" />
        </svg>
      </div>
      <p className="launch-name">{APP_NAME}</p>
      <div className="launch-bar" aria-hidden>
        <span />
      </div>
      <span className="sr-only" role="status">
        Opening {APP_NAME}…
      </span>
      <div className="launch-stuck">
        <p>This is taking longer than usual.</p>
        <button type="button" data-launch-retry>
          Try again
        </button>
      </div>
    </div>
  );
}

/** Longest the launch screen waits for the page's data; past that the page shows what it has */
const MAX_WAIT_MS = 4000;

/*
 * Lifts the launch screen once the app is actually ready: the page is hydrated (this effect
 * runs), its fonts are in, and the route's loading state (`aria-busy`) has been replaced by the
 * real page. Sign-in is restored on the server, so the page arrives already signed in.
 * Secondary content keeps loading in the page itself. No artificial delay.
 */
function useLaunchGate() {
  useEffect(() => {
    const root = document.documentElement;
    const screen = document.getElementById("launch-screen");
    if (!root.hasAttribute("data-launching") || !screen) return;

    const loading = () => !!document.querySelector("[data-slot=sidebar-inset] [aria-busy=true]");
    let lifted = false;
    let fontsIn = false;

    function lift() {
      if (lifted) return;
      lifted = true;
      observer.disconnect();
      window.clearTimeout(cap);
      const reduce = root.dataset.motion === "reduce";
      const page = document.querySelector<HTMLElement>("[data-slot=sidebar-inset]");
      // Cross-fade: the page comes up as the launch screen goes
      if (page) animate(page, { opacity: [0, 1] }, { duration: 0.4 }).then(() => page.style.removeProperty("opacity"));
      animate(screen!, { opacity: 0, scale: reduce ? 1 : 1.04 }, { duration: reduce ? 0.2 : 0.35, ease: [0.4, 0, 0.2, 1] }).then(() => {
        root.removeAttribute("data-launching");
        root.removeAttribute("data-launch-stuck");
      });
    }

    const observer = new MutationObserver(() => fontsIn && !loading() && lift());
    observer.observe(document.body, { childList: true, subtree: true });
    const cap = window.setTimeout(lift, MAX_WAIT_MS);
    Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 800))]).then(() => {
      fontsIn = true;
      if (!loading()) lift();
    });

    return () => {
      observer.disconnect();
      window.clearTimeout(cap);
    };
  }, []);
}
