import { cn } from "@/lib/utils"

/**
 * One placeholder "bone" (see `.skeleton` in globals.css): a faint tint of the text colour, so it
 * works on any surface in both themes, with a slow shared shimmer. Shown at once, never faded in,
 * so a page's loading shell can be swapped for the page's own identical one without a blink.
 * Build bigger placeholders from app/components/loading, not ad-hoc stacks of these.
 */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="skeleton" aria-hidden className={cn("skeleton rounded-md", className)} {...props} />
}

export { Skeleton }
