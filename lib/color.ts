// Theme colours as CSS variables, so they follow light / dark mode.
// Works in inline styles and SVG attributes (fill, stroke).
export const C = {
  sage: "var(--primary)",
  sageText: "var(--sage-text)",
  onSage: "var(--primary-foreground)",
  fg: "var(--foreground)",
  muted: "var(--muted-foreground)",
  border: "var(--border)",
  track: "var(--chart-track)",
  danger: "var(--destructive)",
  sand: "var(--chart-2)",
  slate: "var(--chart-3)",
  clay: "var(--chart-4)",
  stone: "var(--chart-5)",
} as const;

/** Quiet categorical palette (sage first). Use with an emoji/label so colour isn't the only cue. */
export const CATEGORY_TONES = [C.sage, C.sand, C.slate, C.clay, C.stone] as const;

/** Colour at `pct`% opacity, e.g. tint(C.sage, 12) for a soft background. */
export function tint(color: string, pct: number) {
  return `color-mix(in oklab, ${color} ${pct}%, transparent)`;
}
