"use client";

import { usePathname } from "next/navigation";
import { ChevronDown, Plus } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useQuickAdd } from "@/app/components/useQuickAdd";
import { NAV } from "@/constants/Sidebar";

const BUTTON =
  "inline-flex h-9 items-center gap-1.5 rounded-lg bg-foreground px-3.5 text-sm font-medium text-background transition hover:opacity-90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

// Slim sticky bar: sidebar toggle, current section, and a context-aware quick add
export default function AppTopbar() {
  const pathname = usePathname();
  const actions = useQuickAdd();
  const current = actions.find((a) => pathname.startsWith(a.href));
  const section = NAV.find((n) => pathname === n.href || pathname.startsWith(`${n.href}/`))?.title ?? (pathname.startsWith("/settings") ? "Settings" : "");

  return (
    <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-3 border-b border-border/70 bg-background/85 px-4 backdrop-blur-md sm:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <SidebarTrigger className="-ml-1.5 size-8 text-muted-foreground hover:text-foreground" />
        <span className="h-4 w-px bg-border" aria-hidden />
        <span className="truncate pl-1 text-sm font-medium">{section}</span>
      </div>

      {current ? (
        <button type="button" onClick={current.run} className={BUTTON}>
          <Plus className="size-4" />
          <span className="hidden sm:inline">New {current.label.toLowerCase()}</span>
        </button>
      ) : (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <button type="button" className={BUTTON} aria-label="Quick add">
              <Plus className="size-4" />
              <span className="hidden sm:inline">New</span>
              <ChevronDown className="hidden size-3.5 opacity-70 sm:block" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-48 rounded-xl p-1">
            {actions.map((a) => (
              <DropdownMenuItem key={a.href} onSelect={a.run} className="gap-2.5 rounded-lg py-2">
                <a.icon className="size-4 text-muted-foreground" />
                {a.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </header>
  );
}
