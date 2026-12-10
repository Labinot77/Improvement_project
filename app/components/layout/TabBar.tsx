"use client";

import { NavPending } from "./NavPending";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { CandlestickChart, Ellipsis, Home, ListChecks, Plus } from "lucide-react";
import { useModal } from "@/providers/Modalprovider";
import { SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useNotifications } from "@/app/components/notifications/NotificationsProvider";

/*
 * Phone navigation (the only navigation on phones; there's no top bar):
 *   Home · To-do · [ Create ] · Trading · More
 * Create opens a quick-action sheet; More holds the other sections, search, account and theme.
 * Change the tabs here and in TAB_HREFS (MobileSheets.tsx), which keeps them out of More.
 */
const LEFT = [
  { title: "Home", href: "/main", icon: Home },
  { title: "To-do", href: "/progress", icon: ListChecks },
];
const RIGHT = [{ title: "Trading", href: "/trading", icon: CandlestickChart }];

const TAB =
  "relative flex flex-1 select-none flex-col items-center justify-center gap-0.5 pt-1.5 text-2xs font-medium transition-colors active:opacity-60 [-webkit-touch-callout:none]";

export function TabBar() {
  const pathname = usePathname();
  const { open } = useModal();
  const is = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const inTabs = [...LEFT, ...RIGHT].some((t) => is(t.href));
  const { unread } = useNotifications();

  const tab = ({ title, href, icon: Icon }: (typeof LEFT)[number]) => {
    const active = is(href);
    return (
      <li key={href} className="flex flex-1">
        <Link href={href} aria-current={active ? "page" : undefined} className={cn(TAB, active ? "text-brand" : "text-muted-foreground")}>
          <TabIcon active={active}>
            <Icon className="size-[22px]" strokeWidth={active ? 2.2 : 1.8} />
            {!active && <NavPending variant="tab" />}
          </TabIcon>
          {title}
        </Link>
      </li>
    );
  };

  return (
    <>
      {/* iPhone status bar: content scrolls under a frosted strip instead of under the clock */}
      <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-30 h-[env(safe-area-inset-top)] bg-background/85 backdrop-blur-xl md:hidden" />

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border/70 bg-background/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl backdrop-saturate-150 md:hidden"
      >
        <ul className="mx-auto flex h-14 max-w-lg items-stretch px-1">
          {LEFT.map(tab)}

          {/* Create: raised, in the middle, within thumb reach */}
          <li className="flex flex-1 justify-center">
            <button
              type="button"
              onClick={() => open("quick_create", {})}
              aria-haspopup="dialog"
              aria-label="Create"
              className="relative -mt-4 flex select-none flex-col items-center gap-1 text-2xs font-medium text-muted-foreground [-webkit-touch-callout:none]"
            >
              <span className="grid size-[3.25rem] place-items-center rounded-full bg-gradient-brand text-primary-foreground shadow-glow ring-4 ring-background transition active:scale-95">
                <Plus className="size-6" strokeWidth={2.4} />
              </span>
              Create
            </button>
          </li>

          {RIGHT.map(tab)}

          <li className="flex flex-1">
            <button
              type="button"
              onClick={() => open("more_menu", {})}
              aria-haspopup="dialog"
              className={cn(TAB, !inTabs ? "text-brand" : "text-muted-foreground")}
            >
              <TabIcon active={!inTabs}>
                <Ellipsis className="size-[22px]" strokeWidth={!inTabs ? 2.2 : 1.8} />
                {unread > 0 && <span className="absolute -right-1.5 -top-0.5 size-2 rounded-full bg-destructive ring-2 ring-background" aria-label={`${unread} unread notifications`} />}
              </TabIcon>
              More
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}

// Active tab: a soft pill slides behind the icon
function TabIcon({ active, children }: { active: boolean; children: React.ReactNode }) {
  return (
    <span className="relative grid h-7 w-14 place-items-center">
      {active && <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-full bg-primary/12" transition={SPRING} aria-hidden />}
      <span className="relative">{children}</span>
    </span>
  );
}
