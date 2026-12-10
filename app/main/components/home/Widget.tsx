"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { motion } from "motion/react";
import { SPRING } from "@/lib/motion";
import { ArrowUpRight } from "lucide-react";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const MotionCard = motion.create(Card);

type Props = {
  title: string;
  href?: string;
  linkLabel?: string;
  icon?: ReactNode;
  /** Small element next to the title, e.g. a badge */
  meta?: ReactNode;
  /** Gradient surface + border in dark mode, for the card that matters most */
  highlight?: boolean;
  className?: string;
  contentClassName?: string;
  /**
   * The card while its data is loading: same frame and title, `children` are placeholders.
   * Loaded cards fade their content in (CSS `reveal`); the frame never animates, so swapping
   * the placeholder card for the loaded one only changes what's inside.
   */
  placeholder?: boolean;
  children: ReactNode;
};

// Dashboard card: icon + title, an optional badge, and a link to the full section
export function Widget({ title, href, linkLabel = "Open", icon, meta, highlight, className, contentClassName, placeholder, children }: Props) {
  return (
    <MotionCard
      highlight={highlight}
      aria-busy={placeholder || undefined}
      // A small lift on hover
      whileHover={{ y: -2 }}
      transition={SPRING}
      className={cn("group/widget hover:border-foreground/15", className)}
    >
      <CardHeader>
        <CardTitle>
          {icon && (
            <span className="grid size-7 place-items-center rounded-lg bg-primary/12 text-brand [&_svg]:size-4">{icon}</span>
          )}
          {title}
          {meta}
        </CardTitle>
        {href && (
          <CardAction>
            <Link
              href={href}
              className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-1 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {linkLabel}
              <ArrowUpRight className="size-3.5 transition-transform group-hover/widget:-translate-y-px group-hover/widget:translate-x-px" />
            </Link>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className={cn("pb-5 sm:pb-6", !placeholder && "reveal", contentClassName)}>{children}</CardContent>
    </MotionCard>
  );
}

// Friendly empty state: a quiet icon, one line, and an optional action
export function Empty({ icon, children, action }: { icon?: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-4 text-center">
      {icon && (
        <span className="grid size-10 place-items-center rounded-full bg-muted text-muted-foreground [&_svg]:size-5">{icon}</span>
      )}
      <p className="max-w-60 text-sm text-muted-foreground">{children}</p>
      {action}
    </div>
  );
}

export const LINK_BUTTON =
  "inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm text-foreground transition-colors hover:bg-muted active:scale-[0.98] [&_svg]:size-3.5";
