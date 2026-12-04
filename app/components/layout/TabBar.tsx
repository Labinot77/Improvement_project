"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { motion } from "motion/react";
import { BookOpen, CalendarDays, CandlestickChart, ChevronRight, Ellipsis, Home, ListChecks, Moon, NotebookPen, Activity, Settings, UtensilsCrossed } from "lucide-react";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { ThemeToggle } from "./ThemeToggle";
import { SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";

// Phone navigation: the four most used sections, everything else under More
const TABS = [
  { title: "Home", href: "/main", icon: Home },
  { title: "To-do", href: "/progress", icon: ListChecks },
  { title: "Journal", href: "/journal", icon: NotebookPen },
  { title: "Activity", href: "/activity", icon: Activity },
];
const MORE = [
  { title: "Calendar", href: "/calendar", icon: CalendarDays, hint: "Your whole life, by date" },
  { title: "Trading Journal", href: "/trading", icon: CandlestickChart, hint: "Trades, stats and reviews" },
  { title: "Sleep", href: "/sleep", icon: Moon, hint: "Nightly log and trends" },
  { title: "Recipes", href: "/recipes", icon: UtensilsCrossed, hint: "Collection and meal plan" },
  { title: "Lessons Learned", href: "/lessons", icon: BookOpen, hint: "What life teaches you" },
  { title: "Settings", href: "/settings", icon: Settings, hint: "Appearance and app info" },
];

const TAB =
  "relative flex flex-1 select-none flex-col items-center justify-center gap-0.5 pt-1.5 text-2xs font-medium transition-colors active:opacity-60 [-webkit-touch-callout:none]";

/** iOS-style tab bar (phones only). Sits above the home indicator; content gets matching bottom padding. */
export function TabBar() {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const is = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const moreActive = MORE.some((m) => is(m.href));

  return (
    <>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border/70 bg-background/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl backdrop-saturate-150 md:hidden"
      >
        <ul className="mx-auto flex h-[3.25rem] max-w-lg items-stretch">
          {TABS.map(({ title, href, icon: Icon }) => {
            const active = is(href);
            return (
              <li key={href} className="flex flex-1">
                <Link href={href} aria-current={active ? "page" : undefined} className={cn(TAB, active ? "text-brand" : "text-muted-foreground")}>
                  <TabIcon active={active}>
                    <Icon className="size-[22px]" strokeWidth={active ? 2.2 : 1.8} />
                  </TabIcon>
                  {title}
                </Link>
              </li>
            );
          })}
          <li className="flex flex-1">
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              className={cn(TAB, moreActive ? "text-brand" : "text-muted-foreground")}
            >
              <TabIcon active={moreActive}>
                <Ellipsis className="size-[22px]" strokeWidth={moreActive ? 2.2 : 1.8} />
              </TabIcon>
              More
            </button>
          </li>
        </ul>
      </nav>

      {/* More: an iOS grouped list in a bottom sheet */}
      <Drawer open={moreOpen} onOpenChange={setMoreOpen}>
        <DrawerContent className="border-border bg-background pb-[max(1rem,env(safe-area-inset-bottom))]">
          <DrawerTitle className="px-5 pt-3 text-lg font-semibold">More</DrawerTitle>
          <DrawerDescription className="sr-only">Other sections and settings</DrawerDescription>
          <ul className="mx-4 mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {MORE.map(({ title, href, icon: Icon, hint }) => (
              <li key={href}>
                <Link
                  href={href}
                  onClick={() => setMoreOpen(false)}
                  aria-current={is(href) ? "page" : undefined}
                  className="flex min-h-14 items-center gap-3 px-4 py-2.5 transition-colors active:bg-muted"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/12 text-brand">
                    <Icon className="size-[18px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-md font-medium">{title}</span>
                    <span className="block truncate text-xs text-muted-foreground">{hint}</span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground/70" />
                </Link>
              </li>
            ))}
          </ul>
          <div className="mx-4 mt-4 flex min-h-14 items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-2.5">
            <span className="text-md font-medium">Appearance</span>
            <ThemeToggle className="w-44" />
          </div>
        </DrawerContent>
      </Drawer>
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
