"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SWAP } from "@/lib/motion";

type Panel = { id: string; label: string; content: ReactNode };

/** Training insights in tabs, so the page shows one chart group at a time instead of a wall of charts. */
export function ActivityInsights({ panels }: { panels: Panel[] }) {
  const [tab, setTab] = useState(panels[0]?.id ?? "");
  const current = panels.find((p) => p.id === tab) ?? panels[0];
  if (!current) return null;

  return (
    <section aria-labelledby="insights-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="insights-title" className="text-lg font-semibold">
          Insights
        </h2>
        <Tabs value={current.id} onValueChange={setTab}>
          <TabsList aria-label="Insight type">
            {panels.map((p) => (
              <TabsTrigger key={p.id} value={p.id}>
                {p.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={current.id} {...SWAP} className="space-y-4">
          {current.content}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
