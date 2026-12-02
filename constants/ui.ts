// Shared surface styles used by every page (see the tokens in app/globals.css)
export const CARD = "rounded-xl border border-border bg-card shadow-card";
/** Small muted label above a value. Sentence case, no tracking. */
export const EYEBROW = "text-sm text-muted-foreground";
export const AXIS_TICK = { fill: "var(--muted-foreground)", fontSize: 11 };
export const GRID_STROKE = "var(--border)";
/** Page wrapper: consistent width and spacing on every page */
/** Page wrapper: wide (up to 1680px) so dashboards use the screen, same on every page */
export const PAGE = "mx-auto w-full max-w-[1680px] space-y-6 px-4 py-6 sm:space-y-8 sm:px-6 sm:py-8 lg:px-8 2xl:px-10";
