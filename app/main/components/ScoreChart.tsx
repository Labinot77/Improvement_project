"use client";

import { useReducedMotionPref } from "@/lib/motionPref";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { AXIS_TICK, CARD, GRID_STROKE } from "@/constants/ui";
import type { DayFacts } from "@/app/main/data/main";

const config = { value: { label: "Day score", color: "var(--primary)" } } satisfies ChartConfig;

// Bar colour by score band
function bandColor(score: number | null) {
  if (score === null) return "color-mix(in oklab, var(--foreground) 10%, transparent)";
  if (score >= 75) return "var(--primary)";
  if (score >= 50) return "var(--chart-3)";
  return "var(--primary)";
}

type Props = { days: DayFacts[]; avg: number | null; selected: string; onSelect: (date: string) => void };

// Daily score bars; tap a day to see what made it up
export function ScoreChart({ days, avg, selected, onSelect }: Props) {
  const animate = !useReducedMotionPref(); // charts grow in unless motion is reduced
  const data = days.map((d) => ({
    ...d,
    label: new Date(`${d.date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    value: d.score ?? 0,
  }));

  return (
    <section className={`${CARD} p-6 sm:p-8`}>
      <h2 className="text-lg font-semibold">Day score</h2>
      <p className="mb-6 text-sm text-muted-foreground">
        To-dos, sleep, movement and learning in one number. {avg !== null && `Your ${days.length}-day average is ${avg}.`}
      </p>
      <ChartContainer config={config} className="h-64 w-full">
        <BarChart data={data} margin={{ top: 4, right: 0, left: -20, bottom: 0 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" stroke={GRID_STROKE} />
          <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} minTickGap={16} />
          <YAxis domain={[0, 100]} tick={AXIS_TICK} axisLine={false} tickLine={false} />
          {avg !== null && <ReferenceLine y={avg} stroke="var(--primary)" strokeDasharray="4 4" strokeOpacity={0.5} />}
          <ChartTooltip cursor={{ fill: "color-mix(in oklab, var(--foreground) 5%, transparent)" }} content={<ChartTooltipContent hideIndicator />} />
          <Bar isAnimationActive={animate}
            dataKey="value"
            radius={[6, 6, 2, 2]}
            className="cursor-pointer"
            onClick={(d) => onSelect((d.payload as DayFacts).date)}
          >
            {data.map((d) => (
              <Cell key={d.date} fill={bandColor(d.score)} fillOpacity={d.date === selected ? 1 : 0.6} />
            ))}
          </Bar>
        </BarChart>
      </ChartContainer>
    </section>
  );
}
