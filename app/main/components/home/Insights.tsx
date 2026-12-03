"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { SPRING_SOFT } from "@/lib/motion";
import { ChevronDown, LineChart } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

// "Insights & patterns": the full analysis, one click away. Motion animates
// the height so the page below slides rather than jumps.
export function Insights({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible id="insights" open={open} onOpenChange={setOpen} className="scroll-mt-20">
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-card px-5 py-4 text-left shadow-card transition-colors hover:border-foreground/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:px-6">
        <span className="flex items-center gap-3">
          <span className="grid size-8 place-items-center rounded-lg bg-primary/12 text-brand">
            <LineChart className="size-4" />
          </span>
          <span>
            <span className="block text-md font-medium">Insights &amp; patterns</span>
            <span className="block text-sm text-muted-foreground">Trends across areas, your weekly balance, and what affects what.</span>
          </span>
        </span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} className="shrink-0 text-muted-foreground">
          <ChevronDown className="size-4" />
        </motion.span>
      </CollapsibleTrigger>
      <AnimatePresence initial={false}>
        {open && (
          <CollapsibleContent forceMount asChild>
            <motion.div
              key="insights"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={SPRING_SOFT}
              className="overflow-hidden"
            >
              <div className="space-y-5 pt-5">{children}</div>
            </motion.div>
          </CollapsibleContent>
        )}
      </AnimatePresence>
    </Collapsible>
  );
}
