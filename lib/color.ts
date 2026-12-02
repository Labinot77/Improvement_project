// Theme colours as CSS variables, so they follow light / dark mode.
// Works in inline styles and SVG attributes (fill, stroke).
export const C = {
  brand: "var(--primary)", // forest green / lavender
  brandText: "var(--brand-text)",
  onBrand: "var(--primary-foreground)",
  accent2: "var(--accent-2)", // sage / teal
  accent3: "var(--accent-3)", // sand / blue
  fg: "var(--foreground)",
  muted: "var(--muted-foreground)",
  border: "var(--border)",
  track: "var(--chart-track)",
  danger: "var(--destructive)",
  // Categorical tones (chart-2…5), used alongside an emoji or label
  tone2: "var(--chart-2)",
  tone3: "var(--chart-3)",
  tone4: "var(--chart-4)",
  tone5: "var(--chart-5)",
} as const;

/** Quiet categorical palette, brand first. */
export const CATEGORY_TONES = [C.brand, C.tone2, C.tone3, C.tone4, C.tone5] as const;

/** Colour at `pct`% opacity, e.g. tint(C.brand, 12) for a soft background. */
export function tint(color: string, pct: number) {
  return `color-mix(in oklab, ${color} ${pct}%, transparent)`;
}
