"use client";

/*
 * Keep the window where it is while a server action runs.
 *
 *   await keepScroll(() => createTask(values));
 *
 * A server action that calls revalidatePath() re-renders the page. Several
 * things can move the window while that happens: the router scrolling the
 * refreshed segment into view, the page briefly getting shorter while parts
 * re-render (the browser then clamps the scroll position, often to the top),
 * or a mobile drawer restoring the body after it was pinned with
 * `position: fixed`. While the action runs, and for a short time after it
 * finishes, any of those moves is undone, so you stay where you were.
 *
 * Scrolling yourself (wheel, touch, keys) ends the hold right away.
 */

const HOLD_AFTER_MS = 2500; // the refreshed page commits shortly after the action resolves
const USER_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);

let release: (() => void) | null = null;

// While a drawer pins the body (iOS), window.scrollY reads 0 and the real
// offset lives in body.style.top
function bodyIsPinned() {
  return document.body.style.position === "fixed";
}
function currentScroll() {
  if (bodyIsPinned()) {
    return {
      x: -parseInt(document.body.style.left || "0", 10) || 0,
      y: -parseInt(document.body.style.top || "0", 10) || 0,
    };
  }
  return { x: window.scrollX, y: window.scrollY };
}

export async function keepScroll<T>(run: () => Promise<T>): Promise<T> {
  if (typeof window === "undefined") return run();

  release?.(); // a newer action takes over
  const { x, y } = currentScroll();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const restore = () => {
    if (bodyIsPinned()) return; // the drawer puts it back itself when it closes
    if (window.scrollX !== x || window.scrollY !== y) window.scrollTo({ left: x, top: y, behavior: "instant" });
  };

  // Scrolling inside an open modal doesn't move the page, so it doesn't count
  const inModal = (e: Event) => !!(e.target as Element | null)?.closest?.("[role=dialog]");
  const onPointerScroll = (e: Event) => {
    if (!inModal(e)) stop();
  };
  const onKey = (e: KeyboardEvent) => {
    // Typing a space inside a field isn't a scroll either
    if (inModal(e) || (e.target as Element | null)?.closest?.("input, textarea, select, [contenteditable]")) return;
    if (USER_KEYS.has(e.key)) stop();
  };

  // The page can shrink and grow back while it re-renders; put the scroll back once it's tall enough again
  const resize = new ResizeObserver(restore);

  const stop = () => {
    clearTimeout(timer);
    resize.disconnect();
    window.removeEventListener("scroll", restore);
    window.removeEventListener("wheel", onPointerScroll);
    window.removeEventListener("touchmove", onPointerScroll);
    window.removeEventListener("keydown", onKey);
    if (release === stop) release = null;
  };

  release = stop;
  resize.observe(document.body);
  window.addEventListener("scroll", restore, { passive: true });
  window.addEventListener("wheel", onPointerScroll, { passive: true });
  window.addEventListener("touchmove", onPointerScroll, { passive: true });
  window.addEventListener("keydown", onKey);

  try {
    return await run();
  } finally {
    restore();
    if (release === stop) timer = setTimeout(stop, HOLD_AFTER_MS);
  }
}
