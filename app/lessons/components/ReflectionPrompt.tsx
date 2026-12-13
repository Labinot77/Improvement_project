"use client";

import { useMemo } from "react";
import { useToday } from "@/lib/today";
import { REFLECTION_PROMPTS } from "@/app/lessons/constants/Reflection_promps";
import { LessonStats } from "./LessonStats";

interface ReflectionPromptProps {
  /** null while loading (the lesson totals show placeholders; the prompt itself is ready) */
  totalLessons: number | null;
  categoryCount: number | null;
}

export function ReflectionPrompt({
  totalLessons,
  categoryCount,
}: ReflectionPromptProps) {
  // A different prompt each day, the same one on the server and the device (see lib/today.tsx)
  const currentDate = useToday();
  const prompt = useMemo(() => {
    const dateSeed = currentDate.split("-").reduce((sum, part) => sum + Number(part), 0);
    return REFLECTION_PROMPTS[dateSeed % REFLECTION_PROMPTS.length];
  }, [currentDate]);

  return (
    <section
      className="flex flex-col justify-between gap-6 rounded-xl border border-border bg-card p-6 sm:p-8 md:flex-row md:items-center"
    >
      <div className="max-w-2xl">
        <p className="text-xs font-medium text-brand">
          Reflection prompt
        </p>

        <h2 className="mt-4 text-2xl font-semibold leading-snug">
          {prompt}
        </h2>

        <p className="mt-3 text-muted-foreground">
          Turn experience into something you can return to.
        </p>
      </div>

        <LessonStats totalLessons={totalLessons} categoryCount={categoryCount} />
    </section>
  );
}