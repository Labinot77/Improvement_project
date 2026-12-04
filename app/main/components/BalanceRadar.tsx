"use client";

import { useReducedMotionPref } from "@/lib/motionPref";
import { PolarAngleAxis, PolarGrid, Radar, RadarChart } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { CARD } from "@/constants/ui";
import type { weeklyBalance } from "@/app/main/data/main";

const config = {
  thisWeek: { label: "This week", color: "var(--primary)" },
  lastWeek: { label: "Last week", color: "var(--muted-foreground)" },
} satisfies ChartConfig;

// Radar of each area this week vs last week
export function BalanceRadar({ rows }: { rows: ReturnType<typeof weeklyBalance> }) {
  const animate = !useReducedMotionPref(); // charts grow in unless motion is reduced
  return (
    <section className={`${CARD} p-6 sm:p-8`}>
      <h2 className="text-lg font-semibold">Weekly balance</h2>
      <p className="text-sm text-muted-foreground">Each area scored 0–100. Purple is this week.</p>
      <ChartContainer config={config} className="mx-auto mt-4 aspect-square max-h-72 w-full">
        <RadarChart data={rows} outerRadius="72%">
          <PolarGrid stroke="color-mix(in oklab, var(--foreground) 13%, transparent)" />
          <PolarAngleAxis dataKey="area" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Radar isAnimationActive={animate} dataKey="lastWeek" stroke="var(--color-lastWeek)" fill="var(--color-lastWeek)" fillOpacity={0.12} />
          <Radar isAnimationActive={animate} dataKey="thisWeek" stroke="var(--color-thisWeek)" fill="var(--color-thisWeek)" fillOpacity={0.35} />
        </RadarChart>
      </ChartContainer>
    </section>
  );
}
