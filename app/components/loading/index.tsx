import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { CARD } from "@/constants/ui";

/*
 * The loading system. One set of placeholders for every page, so loading looks the same
 * everywhere and each placeholder takes the space of what it stands for.
 *
 * How pages load (see docs at the end of this file):
 *   - A page's static parts (titles, card frames and their titles) are real from the start:
 *     only data is a placeholder, so the page looks "already there".
 *   - Each section exports a shell used twice: by its route `loading.tsx` (shown the instant you
 *     click) and as the page's own Suspense fallbacks. Identical markup, so when the page takes
 *     over from the loading screen nothing changes on screen.
 *   - Content that arrives is wrapped in <Reveal> (or gets the `reveal` class): a short fade.
 *   - Refreshes after a change keep what's on screen (React transitions), never placeholders.
 */

/** Lines of text: widths cycle through `widths`, the last line shorter, like a real paragraph */
export function SkeletonText({ lines = 3, widths = ["100%", "92%", "96%"], className, line = "h-3.5" }: { lines?: number; widths?: string[]; className?: string; line?: string }) {
  return (
    <div className={cn("space-y-2.5", className)} aria-hidden>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={line} style={{ width: i === lines - 1 && lines > 1 ? "62%" : widths[i % widths.length] }} />
      ))}
    </div>
  );
}

/** A number with its label and hint, as in a stat tile (the tile's frame comes from the caller) */
export function SkeletonStat({ label = true, hint = true, value = "w-20" }: { label?: boolean; hint?: boolean; value?: string }) {
  return (
    <div className="space-y-2.5" aria-hidden>
      {label && <Skeleton className="h-3.5 w-24" />}
      <Skeleton className={cn("h-7", value)} />
      {hint && <Skeleton className="h-3 w-28" />}
    </div>
  );
}

/**
 * A chart's space: its exact height, a few faint grid lines and a soft baseline shape, instead
 * of one big block, so it reads as "a chart is coming" and nothing moves when it arrives.
 */
export function SkeletonChart({ height = 220, className }: { height?: number; className?: string }) {
  return (
    <div className={cn("relative w-full", className)} style={{ height }} aria-hidden>
      <div className="absolute inset-0 flex flex-col justify-between py-1">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-px w-full bg-border/70" />
        ))}
      </div>
      <Skeleton className="absolute inset-x-0 bottom-0 h-2/5 rounded-sm opacity-70 [clip-path:polygon(0_70%,12%_45%,24%_58%,38%_30%,52%_42%,66%_18%,80%_34%,100%_8%,100%_100%,0_100%)]" />
    </div>
  );
}

/** Rows of a list: a leading mark, a line of text, and a trailing chip, like task or entry rows */
export function SkeletonRows({ count = 5, lead = "size-4 rounded-full", trail = true, className, rowClassName = "px-5 py-4" }: { count?: number; lead?: string | false; trail?: boolean; className?: string; rowClassName?: string }) {
  const widths = ["58%", "72%", "46%", "64%", "52%", "68%"];
  return (
    <div className={cn("divide-y divide-border", className)} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={cn("flex items-center gap-3", rowClassName)}>
          {lead && <Skeleton className={cn("shrink-0", lead)} />}
          <Skeleton className="h-3.5" style={{ width: widths[i % widths.length] }} />
          {trail && <Skeleton className="ml-auto h-5 w-14 shrink-0 rounded-md" />}
        </div>
      ))}
    </div>
  );
}

/** A table: header row and body rows with the given column widths (fr units) */
export function SkeletonTable({ rows = 6, cols = [1, 2, 1, 1] }: { rows?: number; cols?: number[] }) {
  const template = cols.map((c) => `${c}fr`).join(" ");
  return (
    <div className="divide-y divide-border" aria-hidden>
      {Array.from({ length: rows + 1 }, (_, r) => (
        <div key={r} className="grid gap-4 px-5 py-3.5" style={{ gridTemplateColumns: template }}>
          {cols.map((_, c) => (
            <Skeleton key={c} className={cn(r === 0 ? "h-3 w-1/2 opacity-70" : "h-3.5", c === 0 && r > 0 && "w-3/4")} />
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * A card that isn't loaded yet: the real card frame, with its real title when the title doesn't
 * depend on data, and placeholders inside. Pass the same className the loaded card gets.
 */
export function SkeletonCard({ title, icon, className, children, padded = true }: { title?: ReactNode; icon?: ReactNode; className?: string; children?: ReactNode; padded?: boolean }) {
  return (
    <div className={cn(CARD, "flex flex-col", padded && "gap-4 p-5 sm:p-6", className)} aria-hidden>
      {(title || icon) && (
        <div className="flex items-center gap-2.5 text-md font-medium">
          {icon && <span className="grid size-7 place-items-center rounded-lg bg-primary/12 text-brand [&_svg]:size-4">{icon}</span>}
          {title}
        </div>
      )}
      {children}
    </div>
  );
}

/** Announces loading to screen readers once per region (placeholders themselves are hidden) */
export function Loading({ what, children, className }: { what: string; children: ReactNode; className?: string }) {
  return (
    <div className={className} aria-busy="true">
      <span className="sr-only" role="status">
        Loading {what}…
      </span>
      {children}
    </div>
  );
}

/** Wrap content that has just arrived: a short fade in place (see `.reveal` in globals.css) */
export function Reveal({ children, className, as: Tag = "div" }: { children: ReactNode; className?: string; as?: "div" | "section" }) {
  return <Tag className={cn("reveal", className)}>{children}</Tag>;
}
