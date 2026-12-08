import type { ReactNode } from "react";
import { NotificationBell } from "@/app/components/notifications/NotificationCenter";

type Props = {
  title: string;
  subtitle?: ReactNode;
  aside?: ReactNode; // actions or a small stat on the right
};

// Page title + one-line description, with optional content on the right
export default function PageHeader({ title, subtitle, aside }: Props) {
  return (
    <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-[1.75rem] sm:text-display font-semibold leading-tight tracking-tight">{title}</h1>
          {/* Phones have no top bar: the bell sits by the title */}
          <NotificationBell className="-mr-1.5 mt-0.5 shrink-0 md:hidden" />
        </div>
        {subtitle && <p className="mt-1.5 text-md text-muted-foreground">{subtitle}</p>}
      </div>
      {aside && <div className="shrink-0">{aside}</div>}
    </header>
  );
}
