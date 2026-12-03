import { cn } from "@/lib/utils"

/**
 * Loading placeholder. One look everywhere (see `.skeleton` in globals.css):
 * a faint tint of the text colour, so it sits just above whatever surface it's on
 * in both themes, a slow colour pulse (no opacity blinking), and a short delay
 * before it appears, so fast loads never flash a skeleton at all.
 */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="skeleton" aria-hidden className={cn("skeleton rounded-md", className)} {...props} />
}

export { Skeleton }
