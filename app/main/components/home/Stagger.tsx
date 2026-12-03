"use client";

import type { ReactNode } from "react";
import { motion, type Variants } from "motion/react";

/** Card entrance used by every dashboard widget: fade + rise, spring. */
export const ITEM: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 260, damping: 28 } },
};

const CONTAINER: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05, delayChildren: 0.04 } },
};

/** Grid whose widgets enter one after another (instantly with reduced motion). */
export function StaggerGrid({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <motion.div className={className} variants={CONTAINER} initial="hidden" animate="show">
      {children}
    </motion.div>
  );
}
