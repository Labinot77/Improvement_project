/*
 * Shared classes for the filter bar, used by the live bar (FilterBar.tsx) and its loading
 * placeholder (FilterBarSkeleton.tsx), so the swap from placeholder to page moves nothing.
 *
 * Layout:
 *  - Phone: search (+ extra controls such as Sort) on top, full width; the filter chips below in
 *    one row that scrolls sideways, edge to edge, with soft fades where more chips are hidden.
 *  - sm and up: chips first, search on the right of the same row, shrinking to fit. Only when
 *    even the narrow search doesn't fit does it wrap under the chips, still right-aligned.
 *  - Below: one status row with the result count and a removable tag per active filter.
 */
export const BAR = "flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4";
/** Chips: sideways scroller on phones (bleeds to the screen edge), plain block from sm */
export const SCROLLER = "no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:overflow-visible sm:px-0";
/** The segmented track holding the chips */
export const TRACK = "inline-flex h-10 min-w-max items-center gap-0.5 rounded-xl border border-border bg-foreground/[0.03] p-1 sm:h-auto sm:min-h-10 sm:min-w-0 sm:flex-wrap";
export const CHIP =
  "relative flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50";
export const CHIP_ON = "font-medium text-brand";
export const CHIP_OFF = "text-muted-foreground hover:text-foreground";
/** The sliding highlight behind the active chip */
export const PILL = "absolute inset-0 rounded-lg bg-primary/15 ring-1 ring-primary/30";
export const COUNT = "relative inline-flex min-w-[1.25rem] justify-center overflow-hidden text-xs tabular-nums";
/** Search and extra controls; order-first puts them on top on phones */
export const CONTROLS = "-order-1 flex items-center gap-2 sm:order-none sm:flex-1 sm:justify-end";
/** Grows up to 20rem; the bar only wraps it under the chips when less than 13rem is left */
export const SEARCH_WRAP = "relative min-w-0 flex-1 sm:min-w-52 sm:max-w-80";
export const SEARCH_INPUT =
  "h-10 w-full rounded-lg border border-border bg-foreground/[0.03] pl-10 pr-10 text-base text-foreground placeholder:text-muted-foreground/75 transition-[border-color,box-shadow] focus:border-primary/40 focus:outline-none focus:ring-2 focus:ring-primary/20 md:text-sm [&::-webkit-search-cancel-button]:hidden";
/** Native select (e.g. Sort) at the bar's height */
export const SELECT =
  "h-10 w-[6.75rem] shrink-0 sm:w-[8.5rem] cursor-pointer rounded-lg border border-border bg-foreground/[0.03] px-3 text-sm text-foreground/80 transition hover:text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20";
export const STATUS = "flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-2";
