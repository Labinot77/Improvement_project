"use client";

import { motion } from "motion/react";
import { useQuickAdd } from "@/app/components/useQuickAdd";
import { PRESS } from "@/lib/motion";

const SHORT: Record<string, string> = { "Journal entry": "Journal" };

/** Phones: the common "add" actions one thumb-tap away, under the greeting. */
export function QuickActions() {
  const actions = useQuickAdd();
  return (
    <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] md:hidden [&::-webkit-scrollbar]:hidden">
      <ul className="flex w-max gap-2.5">
        {actions.map((a) => (
          <li key={a.href}>
            <motion.button
              type="button"
              onClick={a.run}
              {...PRESS}
              className="flex h-[4.5rem] w-[4.75rem] flex-col items-center justify-center gap-1.5 rounded-2xl border border-border bg-card text-xs font-medium shadow-card"
            >
              <span className="grid size-8 place-items-center rounded-full bg-primary/12 text-brand">
                <a.icon className="size-[18px]" />
              </span>
              {SHORT[a.label] ?? a.label}
            </motion.button>
          </li>
        ))}
      </ul>
    </div>
  );
}
