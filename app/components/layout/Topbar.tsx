"use client";

import { useSyncExternalStore } from "react";
import { motion } from "motion/react";
import { FADE } from "@/lib/motion";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Plus, Search } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useQuickAdd } from "@/app/components/useQuickAdd";
import { APP_NAME, NAV } from "@/constants/Sidebar";
import { useCommandMenu } from "./CommandMenu";
import { AccountMenu } from "./AccountMenu";

const PRIMARY =
  "inline-flex h-9 items-center gap-1.5 max-md:size-10 max-md:justify-center max-md:rounded-full max-md:px-0 rounded-lg bg-gradient-brand px-3.5 text-sm font-medium text-primary-foreground shadow-glow transition hover:bg-gradient-brand-hover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

// Slim sticky bar: sidebar toggle, breadcrumb, ⌘K search and a context-aware "New" button
export default function AppTopbar() {
  const pathname = usePathname();
  const actions = useQuickAdd();
  const openCommand = useCommandMenu();
  const current = actions.find((a) => pathname.startsWith(a.href));
  const scrolled = useScrolled(24);
  const section = NAV.find((n) => pathname === n.href || pathname.startsWith(`${n.href}/`))?.title ?? (pathname.startsWith("/settings") ? "Settings" : "");

  return (
    <header className="sticky top-0 z-20 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center justify-between gap-3 border-b border-border/70 bg-background/80 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-xl backdrop-saturate-150 sm:px-6 lg:px-8 2xl:px-10 max-md:border-transparent max-md:data-[scrolled=true]:border-border/70" data-scrolled={scrolled}>
      {/* Phones: iOS-style compact title that appears once the large page title scrolls away */}
      <motion.span
        className="pointer-events-none absolute inset-x-24 bottom-0 flex h-14 items-center justify-center truncate text-md font-semibold md:hidden"
        initial={false}
        animate={{ opacity: scrolled ? 1 : 0, y: scrolled ? 0 : 4 }}
        transition={FADE}
        aria-hidden
      >
        {section}
      </motion.span>
      <div className="flex min-w-0 items-center gap-2 max-md:hidden">
        <Tooltip>
          <TooltipTrigger asChild>
            <SidebarTrigger className="-ml-1.5 size-8 text-muted-foreground hover:text-foreground" />
          </TooltipTrigger>
          <TooltipContent side="bottom">Toggle sidebar · ⌘B</TooltipContent>
        </Tooltip>
        <span className="h-4 w-px bg-border" aria-hidden />
        <Breadcrumb className="pl-1">
          <BreadcrumbList>
            <BreadcrumbItem className="hidden sm:inline-flex">
              <BreadcrumbLink asChild>
                <Link href="/main">{APP_NAME}</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            {section && (
              <>
                <BreadcrumbSeparator className="hidden sm:block" />
                <BreadcrumbItem>
                  <BreadcrumbPage>{section}</BreadcrumbPage>
                </BreadcrumbItem>
              </>
            )}
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Phones: actions top-right, like Apple Health */}
      <div className="flex items-center gap-2 max-md:ml-auto max-md:gap-1">
        <span className="contents">
        <button
          type="button"
          onClick={openCommand}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card/70 px-2.5 text-sm text-muted-foreground transition-colors hover:border-foreground/20 hover:text-foreground max-md:size-10 max-md:justify-center max-md:rounded-full max-md:border-transparent max-md:bg-transparent max-md:px-0 md:w-56 md:px-3"
          aria-label="Search and commands"
        >
          <Search className="size-4" />
          <span className="hidden md:inline">Search…</span>
          <kbd className="ml-auto hidden rounded border border-border bg-muted px-1.5 font-sans text-2xs md:inline">⌘K</kbd>
        </button>

        {current ? (
          <button type="button" onClick={current.run} className={PRIMARY} aria-label={`New ${current.label.toLowerCase()}`}>
            <Plus className="size-4" />
            <span className="hidden sm:inline">New {current.label.toLowerCase()}</span>
          </button>
        ) : (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <button type="button" className={PRIMARY} aria-label={pathname === "/main" ? "Quick add" : "New"}>
                <Plus className="size-4" />
                <span className="hidden sm:inline">{pathname === "/main" ? "Quick add" : "New"}</span>
                <ChevronDown className="hidden size-3.5 opacity-80 sm:block" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-52 rounded-xl border-border bg-popover p-1 shadow-pop">
              <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Create</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {actions.map((a) => (
                <DropdownMenuItem key={a.href} onSelect={a.run} className="gap-2.5 rounded-lg py-2">
                  <a.icon className="size-4 text-muted-foreground" />
                  {a.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        </span>
        <span className="mx-1 hidden h-5 w-px bg-border md:block" aria-hidden />
        <span className="max-md:ml-1">
          <AccountMenu />
        </span>
      </div>
    </header>
  );
}

// True once the page has scrolled past `y` (drives the phone's compact title)
function useScrolled(y: number) {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener("scroll", cb, { passive: true });
      return () => window.removeEventListener("scroll", cb);
    },
    () => window.scrollY > y,
    () => false,
  );
}
