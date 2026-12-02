"use client";

import type { ReactNode } from "react";
import { ChevronDown, LineChart } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

// "Insights & patterns": the full analysis, one click away
export function Insights({ children }: { children: ReactNode }) {
  return (
    <Collapsible id="insights" className="group scroll-mt-20">
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-card px-5 py-4 text-left shadow-card transition-colors hover:border-foreground/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:px-6">
        <span className="flex items-center gap-3">
          <span className="grid size-8 place-items-center rounded-lg bg-primary/12 text-brand">
            <LineChart className="size-4" />
          </span>
          <span>
            <span className="block text-[15px] font-medium">Insights &amp; patterns</span>
            <span className="block text-sm text-muted-foreground">Trends across areas, your weekly balance, and what affects what.</span>
          </span>
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-5 pt-5 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}
