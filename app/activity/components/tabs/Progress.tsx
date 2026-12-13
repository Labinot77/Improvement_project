"use client";

import type { ReactNode } from "react";
import { CalendarCheck, Clock, Layers, Trophy, Weight } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { useToday } from "@/lib/today";
import { VOLUME_WEEKS, WEEKLY_GOAL } from "@/constants/fitness";
import { CARD } from "@/constants/ui";
import { exerciseStats, formatKg, formatMins, muscleSets, personalRecords, short, weekSummary, weeklyStrength } from "@/app/activity/data/main";
import type { Activity, Exercise } from "@/types/fitness";
import { StrengthChart } from "../StrengthChart";
import { VolumeChart } from "../VolumeChart";
import { MuscleSets } from "../MuscleSets";

type Props = { activities: Activity[]; exercises: Exercise[] };

// "+12m vs last week" / "Same as last week"
function delta(now: number, before: number, fmt: (n: number) => string) {
  const d = now - before;
  if (d === 0) return "Same as last week";
  return `${d > 0 ? "+" : "−"}${fmt(Math.abs(d))} vs last week`;
}

export const STAT_LABELS = ["Workouts this week", "Active time", "Volume lifted", "Sets this week"];

function Tile({ icon, label, value, foot, children }: { icon: ReactNode; label: string; value: ReactNode; foot?: ReactNode; children?: ReactNode }) {
  return (
    <div className={`${CARD} flex flex-col gap-3 p-5`}>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="grid size-7 place-items-center rounded-lg bg-primary/12 text-brand [&_svg]:size-4">{icon}</span>
        {label}
      </div>
      <p className="text-2xl font-semibold tabular-nums tracking-tight">{value}</p>
      {children}
      {foot && <p className="text-xs text-muted-foreground">{foot}</p>}
    </div>
  );
}

/** Progress: this week in numbers, progress per exercise, records, volume and muscles */
export function ProgressTab({ activities, exercises }: Props) {
  const today = useToday();
  const w = weekSummary(activities, today);
  const stats = exerciseStats(activities);
  const logged = exercises.filter((x) => stats.has(x.id)).sort((a, b) => (stats.get(b.id)!.lastDate ?? "").localeCompare(stats.get(a.id)!.lastDate ?? ""));
  const records = personalRecords(activities, exercises, today);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Tile icon={<CalendarCheck />} label={STAT_LABELS[0]} value={<>{w.sessions}<span className="text-base font-normal text-muted-foreground"> / {WEEKLY_GOAL}</span></>}>
          <Progress value={Math.min(100, (w.sessions / WEEKLY_GOAL) * 100)} className="h-1.5" aria-label="Weekly goal progress" />
        </Tile>
        <Tile icon={<Clock />} label={STAT_LABELS[1]} value={w.mins ? formatMins(w.mins) : "0m"} foot={delta(w.mins, w.minsLastWeek, formatMins)} />
        <Tile icon={<Weight />} label={STAT_LABELS[2]} value={formatKg(w.volume)} foot={delta(w.volume, w.volumeLastWeek, formatKg)} />
        <Tile icon={<Layers />} label={STAT_LABELS[3]} value={w.sets} foot={delta(w.sets, w.setsLastWeek, String)} />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <StrengthChart key={logged[0]?.id ?? "none"} activities={activities} exercises={logged} />
        <section className={`${CARD} p-5 sm:p-6`}>
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Trophy className="size-4 text-brand" /> Best sets
          </h2>
          <p className="text-sm text-muted-foreground">Your best set of each exercise. Weight × reps is ranked by estimated one-rep max.</p>
          {records.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">Your records will show up here.</p>
          ) : (
            <ul className="mt-4 max-h-80 space-y-1.5 overflow-y-auto pr-1">
              {records.map((r) => (
                <li key={r.id} className="flex items-center gap-3 rounded-lg bg-muted/50 px-3.5 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">
                      {r.exercise}
                      {r.isNew && <span className="ml-2 rounded-md bg-primary/15 px-1.5 py-0.5 text-2xs font-medium text-brand">New</span>}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {short(r.date)}
                      {r.e1rm ? ` · est. 1RM ${r.e1rm}kg` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums">{r.label}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <VolumeChart rows={weeklyStrength(activities, VOLUME_WEEKS, today)} />
        <MuscleSets rows={muscleSets(activities, today)} />
      </div>
    </div>
  );
}
