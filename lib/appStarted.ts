"use client";

/*
 * Whether the app has already started in this browser tab. Until it has, the page on screen is
 * the one the server sent (and is still streaming in): entrance animations must not start it
 * hidden, or streamed content would stay invisible until the JavaScript loads. After that,
 * pages and cards animate in as usual. Set by app/template.tsx after the first page mounts.
 */
let started = false;

export const appStarted = () => started;
export function markAppStarted() {
  started = true;
}
