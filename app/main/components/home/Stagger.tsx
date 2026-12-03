"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { FADE_UP, STAGGER } from "@/lib/motion";

/** Card entrance used by every dashboard widget (the shared fade-up). */
export const ITEM = FADE_UP;

/** Grid whose widgets enter one after another (instantly with reduced motion). */
export function StaggerGrid({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <motion.div className={className} variants={STAGGER} initial="hidden" animate="show">
      {children}
    </motion.div>
  );
}
