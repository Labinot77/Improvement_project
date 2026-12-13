"use client";

import { useMemo, useState, useTransition } from "react";
import { Archive, ArchiveRestore, Check, Dumbbell, Pencil, Play, X } from "lucide-react";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { ModalBody, ModalButton, ModalFooter, ModalHeader } from "@/app/components/Modal";
import { useModal } from "@/providers/Modalprovider";
import { keepScroll } from "@/lib/keepScroll";
import { useReducedMotionPref } from "@/lib/motionPref";
import { useToday } from "@/lib/today";
import { ACTIVITY_COLOR, FEEL_LABEL, MEASURE_LABEL } from "@/constants/fitness";
import { AXIS_TICK, GRID_STROKE } from "@/constants/ui";
import { setExerciseStatus } from "@/app/activity/actions/main";
import { CHART_METRIC, ago, dayLabel, exerciseHistory, exerciseStats, formatSet, formatSets } from "@/app/activity/data/main";
import type { Activity, Exercise, ExerciseStatus } from "@/types/fitness";
import { FeelDots, TryingBadge } from "./ui";

type Props = { onOpenChange: (open: boolean) => void; exercise: Exercise; activities: Activity[] };

const config = { value: { label: "Best", color: ACTIVITY_COLOR } } satisfies ChartConfig;

/** Drawer: one exercise with its numbers, progress and sessions; edit, try, adopt, drop or archive */
export function ExerciseDetail({ onOpenChange, exercise: x, activities }: Props) {
  const today = useToday();
  const animate = !useReducedMotionPref();
  const { open, setDismissLocked } = useModal();
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const stats = useMemo(() => exerciseStats(activities).get(x.id), [activities, x.id]);
  const history = useMemo(() => exerciseHistory(activities, x), [activities, x]);
  const metric = CHART_METRIC[x.measure];

  function move(status: ExerciseStatus) {
    setError("");
    setDismissLocked(true);
    startTransition(async () => {
      try {
        const res = await keepScroll(() => setExerciseStatus(x.id, status));
        if (res.error) return setError(res.error);
        onOpenChange(false);
      } catch {
        setError("Couldn't reach the server. Try again.");
      } finally {
        setDismissLocked(false);
      }
    });
  }

  const edit = () => open("exercise_form", { exercise: x, onSaved: () => onOpenChange(false) });
  const logIt = () => open("workout_form", { exerciseIds: [x.id] });

  return (
    <>
      <ModalHeader
        icon={<Dumbbell />}
        color={ACTIVITY_COLOR}
        eyebrow={x.status === "trying" ? <TryingBadge /> : x.status === "archived" ? "Archived" : undefined}
        title={x.name}
        subtitle={[x.muscle, MEASURE_LABEL[x.measure], x.equipment].filter(Boolean).join(" · ")}
      />

      <ModalBody className="space-y-6">
        {x.status === "trying" && (
          <section className="rounded-lg border border-primary/40 bg-primary/8 p-4" aria-label="Trying it out">
            <p className="text-sm font-medium">
              Trying since {x.tryingSince ? `${dayLabel(x.tryingSince, today)} (${ago(x.tryingSince, today)})` : "recently"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {stats ? `${stats.sessions} session${stats.sessions > 1 ? "s" : ""} so far.` : "Not logged yet."} Keep it in your routine, or drop it?
            </p>
            <div className="mt-2">
              <FeelDots value={stats?.feel ?? null} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <ModalButton accent={ACTIVITY_COLOR} className="h-9" disabled={pending} onClick={() => move("active")}>
                <Check /> Adopt
              </ModalButton>
              <ModalButton variant="secondary" className="h-9" disabled={pending} onClick={() => move("archived")}>
                <X /> Drop
              </ModalButton>
            </div>
          </section>
        )}

        <dl className="grid grid-cols-3 gap-2">
          {[
            { k: "Sessions", v: stats?.sessions ?? 0 },
            { k: "Best", v: stats?.best ? formatSet(stats.best.set, x.measure) : "—" },
            { k: "Last done", v: stats?.lastDate ? ago(stats.lastDate, today) : "Never" },
          ].map((s) => (
            <div key={s.k} className="rounded-lg bg-muted/60 px-3 py-2.5">
              <dt className="text-xs text-muted-foreground">{s.k}</dt>
              <dd className="mt-0.5 truncate font-semibold tabular-nums">{s.v}</dd>
            </div>
          ))}
        </dl>

        {history.length >= 2 && (
          <section aria-label="Progress">
            <h3 className="mb-2 text-sm font-medium">{metric} per session</h3>
            <ChartContainer config={config} className="h-44 w-full">
              <LineChart data={history} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke={GRID_STROKE} />
                <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} minTickGap={16} />
                <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} domain={["auto", "auto"]} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line isAnimationActive={animate} dataKey="value" name={metric} type="monotone" stroke="var(--color-value)" strokeWidth={2.5} dot={{ r: 3, fill: ACTIVITY_COLOR }} />
              </LineChart>
            </ChartContainer>
          </section>
        )}

        {x.notes && (
          <section>
            <h3 className="mb-1 text-sm font-medium">Notes</h3>
            <p className="text-sm whitespace-pre-wrap text-muted-foreground">{x.notes}</p>
          </section>
        )}

        <section aria-labelledby="x-sessions">
          <h3 id="x-sessions" className="mb-2 text-sm font-medium">
            Sessions
          </h3>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">You haven&apos;t logged this exercise yet.</p>
          ) : (
            <ul className="space-y-1.5">
              {[...history].reverse().slice(0, 12).map((h, i) => (
                <li key={`${h.date}-${i}`} className="rounded-lg border border-border px-3 py-2.5 text-sm">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-medium">{dayLabel(h.date, today)}</span>
                    {h.feel && <span className="text-xs text-muted-foreground">Felt {FEEL_LABEL[h.feel].toLowerCase()}</span>}
                  </div>
                  <p className="mt-0.5 tabular-nums text-muted-foreground">{formatSets(h.sets, x.measure)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </ModalBody>

      <ModalFooter
        error={error}
        start={
          x.status === "archived" ? (
            <ModalButton variant="secondary" disabled={pending} onClick={() => move("active")}>
              <ArchiveRestore /> Restore
            </ModalButton>
          ) : (
            <ModalButton variant="ghost" icon aria-label="Archive exercise" title="Archive" disabled={pending} onClick={() => move("archived")}>
              <Archive />
            </ModalButton>
          )
        }
      >
        <ModalButton variant="secondary" disabled={pending} onClick={edit}>
          <Pencil /> Edit
        </ModalButton>
        {x.status !== "archived" && (
          <ModalButton accent={ACTIVITY_COLOR} disabled={pending} onClick={logIt}>
            <Play /> Log it
          </ModalButton>
        )}
      </ModalFooter>
    </>
  );
}
