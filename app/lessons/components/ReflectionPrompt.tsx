"use client";

import { useMemo } from "react";
import { motion } from "motion/react";
import { SPRING_SOFT } from "@/lib/motion";
import { today } from "@/lib/mics/date";
import { REFLECTION_PROMPTS } from "@/app/lessons/constants/Reflection_promps";
import { fadeUp } from "@/constants/animations";
import { LessonStats } from "./LessonStats";

interface ReflectionPromptProps {
  totalLessons: number;
  categoryCount: number;
}

export function ReflectionPrompt({
  totalLessons,
  categoryCount,
}: ReflectionPromptProps) {
  const prompt = useMemo(() => {
    const currentDate = today();
    const dateSeed = currentDate
      .split("-")
      .reduce((sum, part) => sum + Number(part), 0);

    return REFLECTION_PROMPTS[
      dateSeed % REFLECTION_PROMPTS.length
    ];
  }, []);

  return (
    <motion.section
      variants={fadeUp}
      initial="hidden"
      animate="show"
      className="flex flex-col justify-between gap-6 rounded-xl border border-border bg-card p-6 sm:p-8 md:flex-row md:items-center"
    >
      <motion.div
        variants={fadeUp}
        initial="hidden"
        animate="show"
        transition={SPRING_SOFT}
        className="max-w-2xl"
      >
        <p className="text-xs font-medium text-brand">
          Reflection prompt
        </p>

        <h2 className="mt-4 text-2xl font-semibold leading-snug">
          {prompt}
        </h2>

        <p className="mt-3 text-muted-foreground">
          Turn experience into something you can return to.
        </p>
      </motion.div>

        <LessonStats totalLessons={totalLessons} categoryCount={categoryCount} />
    </motion.section>
  );
}