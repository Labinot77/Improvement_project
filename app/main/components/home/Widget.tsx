import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { CARD } from "@/constants/ui";
import { cn } from "@/lib/utils";

type Props = {
  title: string;
  href?: string;
  linkLabel?: string;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
};

// Dashboard card: small header with a link to the full section
export function Widget({ title, href, linkLabel = "Open", icon, className, children }: Props) {
  return (
    <section className={cn(CARD, "flex flex-col p-5 sm:p-6", className)}>
      <header className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[15px] font-medium">
          {icon && <span className="text-muted-foreground [&_svg]:size-4">{icon}</span>}
          {title}
        </h2>
        {href && (
          <Link
            href={href}
            className="group inline-flex items-center gap-1 rounded-md text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            {linkLabel}
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        )}
      </header>
      <div className="flex flex-1 flex-col">{children}</div>
    </section>
  );
}

// Muted one-liner for widgets with nothing to show yet
export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-start justify-center gap-3 py-2">
      <p className="text-sm text-muted-foreground">{children}</p>
      {action}
    </div>
  );
}

export const LINK_BUTTON =
  "inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-sm text-foreground transition-colors hover:bg-muted active:scale-[0.98]";
