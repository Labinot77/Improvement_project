"use client";

import { motion } from "motion/react";
import { FADE } from "@/lib/motion";

// Pages cross-fade in (template.tsx re-mounts on every navigation). Opacity only,
// so switching sections doesn't move anything, and the skeleton -> content swap is soft.
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={FADE}>
      {children}
    </motion.div>
  );
}
