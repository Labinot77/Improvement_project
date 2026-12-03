"use client";

import { useState } from "react";
import { Moon, Pencil, Sun } from "lucide-react";
import { useModal } from "@/providers/Modalprovider";
import { SLEEP_COLOR, TARGET_HOURS } from "@/constants/sleep/main";
import { CARD } from "@/constants/ui";
import { today } from "@/lib/mics/date";
import { calcDuration, formatDuration } from "@/app/sleep/data/main";
import type { SleepEntry } from "@/types/sleep";
import { TimeField } from "./TimeField";
import { useLogSleep } from "./useLogSleep";

type Props = { entry: SleepEntry | null; usual: { bedtime: string; wakeTime: string } };

// Top card: last night's result, or a one-tap log for it
export function LastNight({ entry, usual }: Props) {
  return entry ? <Logged entry={entry} usual={usual} /> : <QuickLog usual={usual} />;
}

function Bar({ hours }: { hours: number }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-foreground/[0.06]">
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${Math.min(100, (hours / TARGET_HOURS) * 100)}%`, background: SLEEP_COLOR }}
      />
    </div>
  );
}

// Last night is logged: show it, tap to edit
function Logged({ entry, usual }: { entry: SleepEntry; usual: Props["usual"] }) {
  const { open } = useModal();
  const diff = entry.durationHours - TARGET_HOURS;

  return (
    <section className={`${CARD} p-6 sm:p-8`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Last night</p>
          <p className="mt-1 text-5xl font-semibold tabular-nums tracking-tight">{formatDuration(entry.durationHours)}</p>
          <p className="mt-2 text-muted-foreground">
            {entry.bedtime} <span className="text-muted-foreground/75">→</span> {entry.wakeTime}
          </p>
        </div>
        <button
          type="button"
          onClick={() => open("sleep_form", { entry, defaults: usual })}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-4 text-sm text-foreground/80 transition hover:bg-foreground/[0.05] hover:text-foreground"
        >
          <Pencil className="size-4" /> Edit
        </button>
      </div>

      <div className="mt-6 space-y-2">
        <Bar hours={entry.durationHours} />
        <p className="text-sm text-muted-foreground">
          {diff >= 0 ? `Target of ${TARGET_HOURS}h reached` : `${formatDuration(-diff)} short of your ${TARGET_HOURS}h target`}
        </p>
      </div>

      {entry.notes && <p className="mt-5 border-t border-border pt-4 text-sm text-muted-foreground">{entry.notes}</p>}
    </section>
  );
}

// Not logged yet: the two times, prefilled with your usual rhythm, and Save
function QuickLog({ usual }: { usual: Props["usual"] }) {
  const [bedtime, setBedtime] = useState(usual.bedtime);
  const [wakeTime, setWakeTime] = useState(usual.wakeTime);
  const { save, pending, error } = useLogSleep();
  const hours = bedtime && wakeTime ? calcDuration(bedtime, wakeTime) : 0;

  return (
    <section className={`${CARD} p-6 sm:p-8`}>
      <h2 className="text-lg font-semibold">How did you sleep last night?</h2>
      <p className="mt-1 text-sm text-muted-foreground">Your usual times are filled in. Adjust them if last night was different.</p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <TimeField id="quick-bed" label={<><Moon className="size-3.5" /> Went to bed</>} value={bedtime} onChange={setBedtime} />
        <TimeField id="quick-wake" label={<><Sun className="size-3.5" /> Woke up</>} value={wakeTime} onChange={setWakeTime} />
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-48 flex-1 space-y-2">
          <p className="text-sm text-muted-foreground">
            <span className="text-xl font-semibold tabular-nums text-foreground">{formatDuration(hours)}</span> of sleep
          </p>
          <Bar hours={hours} />
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={() => save({ date: today(), bedtime, wakeTime })}
          className="inline-flex h-10 items-center rounded-lg px-4 font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
          style={{ background: SLEEP_COLOR }}
        >
          {pending ? "Saving…" : "Save last night"}
        </button>
      </div>

      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    </section>
  );
}
