"use client";

import { useEffect } from "react";
import { motion } from "motion/react";
import { FADE } from "@/lib/motion";
import { appStarted, markAppStarted } from "@/lib/appStarted";

// Pages cross-fade in when you switch sections (template.tsx re-mounts on every navigation).
// Opacity only, so switching sections doesn't move anything, and the skeleton -> content swap is soft.
export default function Template({ children }: { children: React.ReactNode }) {
  // The first page (straight from the server) shows as it arrives; later pages fade in
  const first = !appStarted();
  useEffect(markAppStarted, []);
  return (
    <motion.div initial={first ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={FADE}>
      {children}
    </motion.div>
  );
}
