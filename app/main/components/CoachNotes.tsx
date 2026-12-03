"use client";

import { motion } from "motion/react";
import { stagger } from "@/lib/motion";
import { AlertTriangle, Sparkles, TrendingUp } from "lucide-react";
import type { CoachNote } from "@/app/main/data/main";

const TONE = {
  good: { icon: TrendingUp, cls: "text-brand bg-primary/10" },
  warn: { icon: AlertTriangle, cls: "text-brand bg-primary/10" },
  info: { icon: Sparkles, cls: "text-brand bg-primary/10" },
};

// Plain-language feedback, staggered in
export function CoachNotes({ notes }: { notes: CoachNote[] }) {
  return (
    <section className="rounded-xl border border-border bg-card p-6 shadow-card sm:p-8">
      <p className="text-xs font-medium text-brand">What stands out</p>
      <ul className="mt-5 space-y-3">
        {notes.map((n, i) => {
          const t = TONE[n.tone];
          return (
            <motion.li
              key={n.text}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={stagger(i)}
              className="flex items-start gap-3"
            >
              <span className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg ${t.cls}`}>
                <t.icon className="size-3.5" />
              </span>
              <span className="leading-relaxed text-foreground">{n.text}</span>
            </motion.li>
          );
        })}
      </ul>
    </section>
  );
}
