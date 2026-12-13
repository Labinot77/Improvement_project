import type { ReactNode } from "react";
import { FlaskConical } from "lucide-react";
import { FEEL_LABEL } from "@/constants/fitness";
import { cn } from "@/lib/utils";

/** Small "Trying" tag next to an exercise that's in Try out */
export function TryingBadge({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-md bg-primary/14 px-1.5 py-0.5 text-2xs font-medium text-brand", className)}>
      <FlaskConical className="size-3" aria-hidden /> Trying
    </span>
  );
}

/** Average "how it felt" as five dots, e.g. 3.5 → ●●●◐○ */
export function FeelDots({ value }: { value: number | null }) {
  if (value === null) return <span className="text-xs text-muted-foreground">Not rated yet</span>;
  return (
    <span className="inline-flex items-center gap-1.5" title={`${value} of 5`}>
      <span className="flex gap-0.5" aria-hidden>
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={cn("size-2 rounded-full", value >= i ? "bg-primary" : value >= i - 0.5 ? "bg-primary/50" : "bg-foreground/12")} />
        ))}
      </span>
      <span className="text-xs text-muted-foreground">{FEEL_LABEL[Math.round(value)]}</span>
    </span>
  );
}

/** Empty state inside a card */
export function Empty({ icon, children, action }: { icon: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center">
      <span className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground [&_svg]:size-5">{icon}</span>
      <p className="max-w-72 text-sm text-muted-foreground">{children}</p>
      {action}
    </div>
  );
}

/** Secondary button used on the page (outline) */
export const SOFT_BUTTON =
  "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-sm font-medium transition-colors hover:bg-muted active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4";

/** Primary (brand) button used on the page */
export const PRIMARY_BUTTON =
  "inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-gradient-brand px-4 text-sm font-medium text-primary-foreground shadow-glow transition hover:bg-gradient-brand-hover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 [&_svg]:size-4";
