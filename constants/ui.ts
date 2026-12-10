// Shared surface styles used by every page (see the tokens in app/globals.css)
export const CARD = "rounded-xl border border-border bg-card shadow-card";
/** Small muted label above a value. Sentence case, no tracking. */
export const EYEBROW = "text-sm text-muted-foreground";
export const AXIS_TICK = { fill: "var(--muted-foreground)", fontSize: 11 };
export const GRID_STROKE = "var(--border)";
/** Page wrapper: fluid (no max width) so every page uses the whole screen; spacing grows with it */
export const PAGE = "w-full space-y-6 px-4 py-6 sm:space-y-7 sm:px-6 sm:py-7 lg:px-8 2xl:px-10";
/** Long-form reading column inside a fluid page (journal entries, lesson text) */
export const READING = "max-w-[72ch]";

/** Journal and lesson cards are all this tall (their text is clamped); list placeholders use it too */
export const PREVIEW_CARD_HEIGHT = "h-[17.5rem]";
