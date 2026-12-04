"use client";

import { AnimatePresence, motion } from "motion/react";
import { FADE } from "@/lib/motion";
import { Masonry } from "@/app/components/Masonry";

/** Journal cards in a masonry layout: each card as tall as its own text */
export function MotionMasonry({ children }: { children: React.ReactNode }) {
  return (
    <Masonry
      columns={{ base: 1, sm: 2, xl: 3, "2xl": 4 }}
      className="gap-4"
      columnClassName="gap-4"
      wrapColumn={(col) => (
        <ul className="flex flex-col gap-4">
          <AnimatePresence initial={false}>{col}</AnimatePresence>
        </ul>
      )}
    >
      {children}
    </Masonry>
  );
}

export function MotionItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={FADE}
      className={className}
    >
      {children}
    </motion.li>
  );
}