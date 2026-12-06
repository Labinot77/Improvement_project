/* Plain (server-safe) module: lib/motionPref.ts is a client module, so constants the root layout
 * inlines into <head> must live here, or the layout receives a client reference instead of the text. */
export const MOTION_KEY = "motion";
export const MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** Inline script for <head>: sets data-motion before the first paint (no flash of animation) */
export const MOTION_SCRIPT = `try{var p=localStorage.getItem("${MOTION_KEY}");document.documentElement.dataset.motion=p==="reduced"||(p!=="full"&&matchMedia("${MOTION_QUERY}").matches)?"reduce":"full"}catch(e){}`;
