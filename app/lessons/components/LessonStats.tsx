"use client"

import { motion } from "motion/react"; 
import { SPRING_SOFT, stagger } from "@/lib/motion";
import { fadeUp } from "@/constants/animations";

interface LessonStatsProps {
  totalLessons: number;
  categoryCount: number;
}

export function LessonStats({
  totalLessons,
  categoryCount,
}: LessonStatsProps) {
  return (
     <div className="flex shrink-0 items-center gap-6 self-start rounded-xl bg-foreground/[0.04] px-6 py-5 md:self-auto">
    <motion.div
      variants={fadeUp}
      initial="hidden"
      animate="show"
      transition={SPRING_SOFT}
    >
      <p className="text-3xl font-semibold tabular-nums">
        {totalLessons}
      </p>
      <p className="text-sm text-muted-foreground">Lessons</p>
    </motion.div>

    <div className="h-10 w-px bg-foreground/10" />

    <motion.div
      variants={fadeUp}
      initial="hidden"
      animate="show"
      transition={stagger(1)}
    >
      <p className="text-3xl font-semibold tabular-nums">
        {categoryCount}
      </p>
      <p className="text-sm text-muted-foreground">Categories</p>
    </motion.div>
  </div>
  );
}