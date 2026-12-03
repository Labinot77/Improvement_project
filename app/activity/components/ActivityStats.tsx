"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { CalendarCheck, Clock, Route, Trophy, Weight } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { CARD } from "@/constants/ui";
import { FADE_UP, STAGGER } from "@/lib/motion";
import { formatKg, formatMins } from "@/app/activity/data/main";
import { WEEKLY_GOAL } from "@/constants/fitness";

type Props = {
  sessions: number;
  sessionsLastWeek: number;
  mins: number;
  minsLastWeek: number;
  km: number;
  kmLastWeek: number;
  tracksDistance: boolean;
  volume: number;
  volumeLastWeek: number;
  prsThisMonth: number;
};

// "+12m vs last week" / "Same as last week"
function delta(now: number, before: number, fmt: (n: number) => string) {
  const d = now - before;
  if (d === 0) return "Same as last week";
  return `${d > 0 ? "+" : "−"}${fmt(Math.abs(d))} vs last week`;
}

function Tile({ icon, label, value, foot, children }: { icon: ReactNode; label: string; value: ReactNode; foot?: ReactNode; children?: ReactNode }) {
  return (
    <motion.div variants={FADE_UP} className={`${CARD} flex flex-col gap-3 p-5`}>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="grid size-7 place-items-center rounded-lg bg-primary/12 text-brand [&_svg]:size-4">{icon}</span>
        {label}
      </div>
      <p className="text-2xl font-semibold tabular-nums tracking-tight">{value}</p>
      {children}
      {foot && <p className="text-xs text-muted-foreground">{foot}</p>}
    </motion.div>
  );
}

/** This week at a glance. Distance shows only if you've logged any; otherwise volume lifted. */
export function ActivityStats(p: Props) {
  const pct = Math.min(100, Math.round((p.sessions / WEEKLY_GOAL) * 100));
  return (
    <motion.div variants={STAGGER} initial="hidden" animate="show" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Tile icon={<CalendarCheck />} label="Workouts this week" value={<>{p.sessions}<span className="text-base font-normal text-muted-foreground"> / {WEEKLY_GOAL}</span></>}>
        <Progress value={pct} className="h-1.5" aria-label="Weekly goal progress" />
      </Tile>
      <Tile icon={<Clock />} label="Active time" value={p.mins ? formatMins(p.mins) : "0m"} foot={delta(p.mins, p.minsLastWeek, formatMins)} />
      {p.tracksDistance ? (
        <Tile icon={<Route />} label="Distance" value={`${p.km} km`} foot={delta(p.km, p.kmLastWeek, (n) => `${Math.round(n * 10) / 10} km`)} />
      ) : (
        <Tile icon={<Weight />} label="Volume lifted" value={formatKg(p.volume)} foot={delta(p.volume, p.volumeLastWeek, formatKg)} />
      )}
      <Tile icon={<Trophy />} label="New PRs" value={p.prsThisMonth} foot="This month" />
    </motion.div>
  );
}
