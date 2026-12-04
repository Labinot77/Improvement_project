"use client";

import { Children, useSyncExternalStore, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/*
 * Masonry: cards keep their own height and stack straight under the card above,
 * instead of a grid row stretching every card to its tallest neighbour.
 * Items go into columns left-to-right (1st, 2nd, 3rd… then wrap), so reading order
 * across the top row stays the same as a grid.
 */

/** Columns per Tailwind breakpoint (min-width), like grid-cols utilities */
export type Columns = { base?: number; sm?: number; md?: number; lg?: number; xl?: number; "2xl"?: number };
const BP: [keyof Columns, number][] = [
  ["2xl", 1536],
  ["xl", 1280],
  ["lg", 1024],
  ["md", 768],
  ["sm", 640],
];

function count(cols: Columns) {
  for (const [k, px] of BP) if (cols[k] && window.matchMedia(`(min-width: ${px}px)`).matches) return cols[k]!;
  return cols.base ?? 1;
}

function subscribe(cb: () => void) {
  window.addEventListener("resize", cb);
  return () => window.removeEventListener("resize", cb);
}

export function useColumnCount(cols: Columns) {
  return useSyncExternalStore(subscribe, () => count(cols), () => cols.base ?? 1);
}

export function Masonry({
  columns,
  children,
  className,
  columnClassName,
  wrapColumn = (c) => c,
}: {
  columns: Columns;
  children: ReactNode;
  className?: string;
  /** Spacing between cards in a column (e.g. "gap-4") */
  columnClassName?: string;
  /** Wrap each column's children (e.g. in <AnimatePresence>) */
  wrapColumn?: (children: ReactNode[]) => ReactNode;
}) {
  const n = useColumnCount(columns);
  const items = Children.toArray(children);
  const cols: ReactNode[][] = Array.from({ length: n }, () => []);
  items.forEach((child, i) => cols[i % n].push(child));
  return (
    <div className={cn("flex items-start", className)}>
      {cols.map((col, i) => (
        <div key={i} className={cn("flex min-w-0 flex-1 flex-col", columnClassName)}>
          {wrapColumn(col)}
        </div>
      ))}
    </div>
  );
}
