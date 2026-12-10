"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { FADE_UP, STAGGER } from "@/lib/motion";
import { appStarted } from "@/lib/appStarted";

/** Card entrance used by every dashboard widget (the shared fade-up). */
export const ITEM = FADE_UP;

/**
 * Grid whose widgets enter one after another (instantly with reduced motion). On the very first
 * page of a visit they show as they stream in instead, so nothing waits for the JavaScript.
 */
export function StaggerGrid({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <motion.div className={className} variants={STAGGER} initial={appStarted() ? "hidden" : false} animate="show">
      {children}
    </motion.div>
  );
}
