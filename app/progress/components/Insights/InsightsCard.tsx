"use client";

import { motion } from "motion/react";
import { stagger } from "@/lib/motion";
import { Sparkles } from "lucide-react";

// Plain-language takeaways, staggered in
export function InsightsCard({ insights }: { insights: string[] }) {
  return (
    <section className="rounded-xl border border-border bg-card p-6 shadow-card sm:p-8">
      <p className="flex items-center gap-2 text-xs font-medium text-brand">
        <Sparkles className="size-3.5" />
        What the data says
      </p>
      <ul className="mt-5 space-y-4">
        {insights.map((text, i) => (
          <motion.li
            key={text}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={stagger(i)}
            className="flex gap-3 leading-relaxed text-foreground"
          >
            <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-primary" />
            {text}
          </motion.li>
        ))}
      </ul>
    </section>
  );
}
