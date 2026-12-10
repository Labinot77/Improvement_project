import type { ReactNode } from "react";

/**
 * The dashboard grid. Cards no longer animate in on their own: each card's frame is there from
 * the start (as a placeholder) and only its content fades in when it arrives (see Widget), so the
 * page builds up calmly instead of cards popping in at different moments.
 */
export function StaggerGrid({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={className}>{children}</div>;
}
