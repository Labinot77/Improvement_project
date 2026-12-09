/**
 * The Life Tracker mark: a day's cycle (the ring) with progress breaking out through it (the
 * rising line and its point). Drawn in currentColor on a 24-unit grid; the ring is softer so the
 * breakout reads first. The app icons in public/icons are rendered from the same geometry by
 * scripts/generate-icons.py, so change both together.
 */
export function BrandMark({ className, strokeWidth = 2.1 }: { className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M8.06 5.28A8.4 8.4 0 1 0 19.89 9.83" strokeOpacity={0.55} />
      <path d="M7.46 14.52 10.52 11.68 12.79 13.49 17.45 8.61" />
      <circle cx="18.58" cy="7.36" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}
