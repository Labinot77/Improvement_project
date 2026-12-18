"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { AnimatePresence, motion, type Transition } from "motion/react";
import { Search, X } from "lucide-react";
import { SPRING } from "@/lib/motion";
import { useReducedMotionPref } from "@/lib/motionPref";
import { BAR, CHIP, CHIP_OFF, CHIP_ON, CONTROLS, COUNT, PILL, SCROLLER, SEARCH_INPUT, SEARCH_WRAP, STATUS, TRACK } from "./styles";

export type FilterOption<K extends string> = { key: K; label: ReactNode; count?: number };
export type FilterTag = { key: string; label: ReactNode; onRemove: () => void };

const INSTANT: Transition = { duration: 0 };
const FADE_EDGE = 24; // px of fade at a scrolled edge

/*
 * One filter bar for the browser-filtered lists (Journal, Lessons, Recipes): chips with a sliding
 * highlight and live counts, a search box ("/" focuses it), optional extra controls (Sort), and a
 * status row with the result count and a removable tag per active filter that animate in and out.
 * Layout is described in ./styles. Reduced motion makes every animation here instant.
 */
export function FilterBar<K extends string>({
  label,
  options,
  active,
  onChange,
  search,
  extra,
  summary,
  tags = [],
  onClear,
}: {
  /** What the chips filter, for screen readers ("Filter lessons") */
  label: string;
  options: FilterOption<K>[];
  active: K;
  onChange: (key: K) => void;
  search: { value: string; onChange: (v: string) => void; placeholder: string; inputRef?: RefObject<HTMLInputElement | null> };
  extra?: ReactNode;
  /** Result line ("12 lessons · page 1 of 2"); announced politely */
  summary: ReactNode;
  tags?: FilterTag[];
  /** Shown as "Clear all" when two or more tags are active */
  onClear?: () => void;
}) {
  const reduce = useReducedMotionPref();
  const spring = reduce ? INSTANT : SPRING;
  const pillId = `filter-pill-${useId()}`;
  const ownInput = useRef<HTMLInputElement>(null);
  const input = search.inputRef ?? ownInput;
  const scroller = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  // Fade the chip row's edges only where chips are scrolled out of view (phones)
  const measure = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const next = { left: max > 1 && el.scrollLeft > 1, right: max > 1 && el.scrollLeft < max - 1 };
    setEdges((e) => (e.left === next.left && e.right === next.right ? e : next));
  }, []);
  useLayoutEffect(() => {
    measure();
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);

  // Keep the active chip in view in the sideways row (never scrolls the page itself)
  useEffect(() => {
    const el = scroller.current;
    const chip = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!el || !chip || el.scrollWidth <= el.clientWidth) return;
    const { left: l, right: r } = chip.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    const pad = 16 + FADE_EDGE;
    const delta = l < box.left + pad ? l - box.left - pad : r > box.right - pad ? r - box.right + pad : 0;
    if (delta) el.scrollBy({ left: delta, behavior: reduce ? "auto" : "smooth" });
  }, [active, reduce]);

  // "/" jumps to the search box (when not already typing somewhere)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as Element | null)?.closest?.("input, textarea, select, [contenteditable], [role=dialog]")) return;
      e.preventDefault();
      input.current?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [input]);

  const mask =
    edges.left || edges.right
      ? `linear-gradient(to right, ${edges.left ? "transparent" : "#000"}, #000 ${edges.left ? FADE_EDGE : 0}px, #000 calc(100% - ${edges.right ? FADE_EDGE : 0}px), ${edges.right ? "transparent" : "#000"})`
      : undefined;

  return (
    <div className="space-y-3">
      <div className={BAR}>
        <div ref={scroller} onScroll={measure} className={SCROLLER} style={{ maskImage: mask, WebkitMaskImage: mask }}>
          <div role="group" aria-label={label} className={TRACK}>
            {options.map((o) => {
              const on = o.key === active;
              return (
                <motion.button
                  key={o.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onChange(o.key)}
                  whileTap={reduce ? undefined : { scale: 0.96 }}
                  transition={spring}
                  className={`${CHIP} ${on ? CHIP_ON : CHIP_OFF}`}
                >
                  {on && <motion.span layoutId={pillId} className={PILL} transition={spring} />}
                  <span className="relative">{o.label}</span>
                  {o.count !== undefined && <Count value={o.count} on={on} transition={spring} />}
                </motion.button>
              );
            })}
          </div>
        </div>

        <div className={CONTROLS}>
          <label className={SEARCH_WRAP}>
            <span className="sr-only">{search.placeholder}</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              ref={input}
              type="search"
              value={search.value}
              onChange={(e) => search.onChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  if (search.value) search.onChange("");
                  else e.currentTarget.blur();
                }
              }}
              placeholder={search.placeholder}
              className={SEARCH_INPUT}
            />
            <span className="absolute right-3 top-1/2 grid size-6 -translate-y-1/2 place-items-center">
              <AnimatePresence initial={false} mode="popLayout">
                {search.value ? (
                  <motion.button
                    key="clear"
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      search.onChange("");
                      input.current?.focus();
                    }}
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.6 }}
                    transition={reduce ? INSTANT : { duration: 0.14 }}
                    className="grid size-6 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
                  >
                    <X className="size-3.5" />
                  </motion.button>
                ) : (
                  <motion.kbd
                    key="hint"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={reduce ? INSTANT : { duration: 0.14 }}
                    className="pointer-events-none hidden rounded border border-border px-1.5 text-2xs text-muted-foreground/75 lg:block"
                    aria-hidden
                  >
                    /
                  </motion.kbd>
                )}
              </AnimatePresence>
            </span>
          </label>
          {extra}
        </div>
      </div>

      <div className={STATUS}>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {summary}
        </p>
        <ActiveTags tags={tags} onClear={onClear} reduce={reduce} />
      </div>
    </div>
  );
}

/** A chip's count; a changed number rolls in from above (or below when it drops) */
function Count({ value, on, transition }: { value: number; on: boolean; transition: Transition }) {
  const [last, setLast] = useState(value);
  const [dir, setDir] = useState(1);
  if (value !== last) {
    setDir(value > last ? 1 : -1);
    setLast(value);
  }
  return (
    <span className={`${COUNT} ${on ? "text-brand/70" : "text-muted-foreground/70"}`}>
      <AnimatePresence initial={false} mode="popLayout" custom={dir}>
        <motion.span
          key={value}
          custom={dir}
          variants={{ from: (d: number) => ({ y: d * -8, opacity: 0 }), to: { y: 0, opacity: 1 }, gone: (d: number) => ({ y: d * 8, opacity: 0 }) }}
          initial="from"
          animate="to"
          exit="gone"
          transition={transition}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** Removable tags for what's filtering the list right now; they pop in and out and the rest slide over */
function ActiveTags({ tags, onClear, reduce }: { tags: FilterTag[]; onClear?: () => void; reduce: boolean }) {
  const pop = reduce ? INSTANT : SPRING;
  const fade = reduce ? INSTANT : { duration: 0.12 };
  return (
    <ul className="flex flex-wrap items-center gap-1.5" aria-label="Active filters">
      <AnimatePresence initial={false} mode="popLayout">
        {tags.map((t) => (
          <motion.li
            key={t.key}
            layout
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1, transition: pop }}
            exit={{ opacity: 0, scale: 0.85, transition: fade }}
            transition={pop}
          >
            <button
              type="button"
              onClick={t.onRemove}
              aria-label={`Remove filter: ${typeof t.label === "string" ? t.label : t.key}`}
              className="group flex h-7 max-w-[16rem] items-center gap-1 rounded-full border border-primary/25 bg-primary/10 pl-2.5 pr-1.5 text-xs font-medium text-brand transition-colors hover:bg-primary/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              <span className="truncate">{t.label}</span>
              <X className="size-3.5 shrink-0 opacity-60 transition-opacity group-hover:opacity-100" aria-hidden />
            </button>
          </motion.li>
        ))}
        {onClear && tags.length > 1 && (
          <motion.li key="__clear" layout initial={{ opacity: 0 }} animate={{ opacity: 1, transition: fade }} exit={{ opacity: 0, transition: fade }} transition={pop}>
            <button type="button" onClick={onClear} className="h-7 rounded-full px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-foreground/[0.05] hover:text-foreground">
              Clear all
            </button>
          </motion.li>
        )}
      </AnimatePresence>
    </ul>
  );
}
