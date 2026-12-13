"use client";

import { useReducedMotionPref } from "@/lib/motionPref";
import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ACTIVITY_COLOR } from "@/constants/fitness";
import { AXIS_TICK, CARD, GRID_STROKE } from "@/constants/ui";
import { CHART_METRIC, exerciseHistory } from "@/app/activity/data/main";
import type { Activity, Exercise } from "@/types/fitness";

const config = { value: { label: "Best", color: ACTIVITY_COLOR } } satisfies ChartConfig;

/** Pick an exercise from your library, see its best set per session over time */
export function StrengthChart({ activities, exercises }: { activities: Activity[]; exercises: Exercise[] }) {
  const animate = !useReducedMotionPref(); // charts grow in unless motion is reduced
  const [id, setId] = useState(exercises[0]?.id ?? "");
  const exercise = exercises.find((x) => x.id === id) ?? exercises[0];
  const data = useMemo(() => (exercise ? exerciseHistory(activities, exercise) : []), [activities, exercise]);
  const metric = exercise ? CHART_METRIC[exercise.measure] : "";
  const first = data[0]?.value;
  const latest = data.at(-1)?.value;
  const change = data.length > 1 && first !== undefined && latest !== undefined ? Math.round((latest - first) * 10) / 10 : null;

  return (
    <section className={`${CARD} p-5 sm:p-6`}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Progress per exercise</h2>
          <p className="text-sm text-muted-foreground">
            {change === null ? `${metric || "Best set"} per session` : `${change >= 0 ? "+" : "−"}${Math.abs(change)} ${metric.toLowerCase()} over ${data.length} sessions`}
          </p>
        </div>
        {exercises.length > 0 && (
          <Select value={exercise?.id} onValueChange={setId}>
            <SelectTrigger aria-label="Exercise" className="h-10 w-full sm:w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {exercises.map((x) => (
                <SelectItem key={x.id} value={x.id}>
                  {x.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {data.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">Log an exercise to see its progress.</p>
      ) : (
        <ChartContainer config={config} className="h-64 w-full">
          <LineChart data={data} margin={{ top: 8, right: 6, left: -16, bottom: 0 }}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" stroke={GRID_STROKE} />
            <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} minTickGap={16} />
            <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} domain={["auto", "auto"]} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Line isAnimationActive={animate} dataKey="value" name={metric} type="monotone" stroke="var(--color-value)" strokeWidth={2.5} dot={{ r: 3, fill: ACTIVITY_COLOR }} />
          </LineChart>
        </ChartContainer>
      )}
    </section>
  );
}
