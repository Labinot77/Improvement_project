"use client";

import { useReducedMotionPref } from "@/lib/motionPref";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { FADE } from "@/lib/motion";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDate } from "@/lib/mics/date";
import { formatDuration } from "@/app/sleep/data/main";
import { TARGET_HOURS } from "@/constants/sleep/main";
import { AXIS_TICK, CARD, GRID_STROKE } from "@/constants/ui";
import type { SleepEntry } from "@/types/sleep";
import { useTodayDate } from "@/lib/today";

const config = { hours: { label: "Slept", color: "var(--chart-1)" } } satisfies ChartConfig;
const RANGE = { week: 7, month: 30 } as const;
type Range = keyof typeof RANGE;

// One bar per night (empty nights show as gaps), with the target as a dashed line
function nights(entries: SleepEntry[], days: number, now: Date) {
  const byDate = new Map(entries.map((e) => [e.date, e.durationHours]));
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - (days - 1 - i));
    const date = formatDate(d);
    const label =
      days <= 7
        ? d.toLocaleDateString("en-GB", { weekday: "short" })
        : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    return { date, label, hours: byDate.get(date) ?? null };
  });
}

/** Weekly / monthly duration chart for the sleep page. */
export function SleepChart({ entries }: { entries: SleepEntry[] }) {
  const animate = !useReducedMotionPref(); // charts grow in unless motion is reduced
  const [range, setRange] = useState<Range>("week");
  const now = useTodayDate();
  const data = nights(entries, RANGE[range], now);
  const logged = data.filter((d) => d.hours !== null).map((d) => d.hours as number);
  const avg = logged.length ? logged.reduce((a, b) => a + b, 0) / logged.length : null;
  const onTarget = logged.filter((h) => h >= TARGET_HOURS).length;

  return (
    <section className={`${CARD} p-5 sm:p-6`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Duration</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {avg ? (
              <>
                {formatDuration(avg)} average · {onTarget} of {logged.length} nights at {TARGET_HOURS}h+
              </>
            ) : (
              `No nights logged in the last ${RANGE[range]} days`
            )}
          </p>
        </div>
        <Tabs value={range} onValueChange={(v) => setRange(v as Range)}>
          <TabsList>
            <TabsTrigger value="week">Week</TabsTrigger>
            <TabsTrigger value="month">Month</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={range}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={FADE}
        >
          <ChartContainer config={config} className="mt-5 h-52 w-full">
            <BarChart data={data} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={GRID_STROKE} strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                tick={AXIS_TICK}
                axisLine={false}
                tickLine={false}
                interval={range === "week" ? 0 : "preserveStartEnd"}
                minTickGap={16}
              />
              <YAxis domain={[0, 10]} ticks={[0, 4, 8]} tick={AXIS_TICK} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}h`} />
              <ReferenceLine y={TARGET_HOURS} stroke="var(--muted-foreground)" strokeDasharray="4 4" strokeOpacity={0.6} />
              <ChartTooltip
                cursor={{ fill: "color-mix(in oklab, var(--foreground) 5%, transparent)" }}
                content={
                  <ChartTooltipContent
                    hideIndicator
                    formatter={(v) => (typeof v === "number" ? formatDuration(v) : "Not logged")}
                  />
                }
              />
              <Bar isAnimationActive={animate} dataKey="hours" radius={[5, 5, 2, 2]} fill="var(--color-hours)" maxBarSize={range === "week" ? 44 : 18}>
                {data.map((d) => (
                  <Cell key={d.date} fillOpacity={d.hours !== null && d.hours >= TARGET_HOURS ? 1 : 0.45} />
                ))}
              </Bar>
            </BarChart>
          </ChartContainer>
        </motion.div>
      </AnimatePresence>
      <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
        <span className="inline-block w-5 border-t border-dashed border-muted-foreground" aria-hidden /> {TARGET_HOURS}h target · lighter bars are
        short nights
      </p>
    </section>
  );
}
