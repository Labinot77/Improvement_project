"use client";

import { ChevronRight, Plus } from "lucide-react";
import { useModal } from "@/providers/Modalprovider";
import { SLEEP_COLOR, TARGET_HOURS } from "@/constants/sleep/main";
import { CARD } from "@/constants/ui";
import { formatDuration, nightLabel, type recentNights } from "@/app/sleep/data/main";
import { useTodayDate } from "@/lib/today";

type Night = ReturnType<typeof recentNights>[number];
const MAX_HOURS = 12; // full bar width

// The last two weeks as a list: tap a night to edit it, or a gap to log it
export function RecentNights({ nights, usual }: { nights: Night[]; usual: { bedtime: string; wakeTime: string } }) {
  const now = useTodayDate();
  const { open } = useModal();

  return (
    <section className={`${CARD} p-6 sm:p-8`}>
      <h2 className="text-lg font-semibold">Last two weeks</h2>
      <p className="mb-5 text-sm text-muted-foreground">Tap a night to change it. The line marks your {TARGET_HOURS}h target.</p>

      <ul className="-mx-2">
        {nights.map(({ date, entry }) => (
          <li key={date}>
            <button
              type="button"
              onClick={() => open("sleep_form", entry ? { entry, defaults: usual } : { date, defaults: usual })}
              className="group grid w-full grid-cols-[6.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-foreground/[0.03] sm:grid-cols-[8rem_minmax(0,1fr)_9rem_auto]"
            >
              <span className={`truncate text-sm ${entry ? "text-foreground/80" : "text-muted-foreground/75"}`}>{nightLabel(date, now)}</span>

              {entry ? (
                <span className="relative h-2 rounded-full bg-foreground/[0.05]">
                  <span
                    className="absolute inset-y-0 left-0 rounded-full"
                    style={{
                      width: `${Math.min(100, (entry.durationHours / MAX_HOURS) * 100)}%`,
                      background: SLEEP_COLOR,
                      opacity: entry.durationHours >= TARGET_HOURS ? 1 : 0.55,
                    }}
                  />
                  <span className="absolute -inset-y-1 w-px bg-foreground/30" style={{ left: `${(TARGET_HOURS / MAX_HOURS) * 100}%` }} />
                </span>
              ) : (
                <span className="h-2 rounded-full border border-dashed border-border" />
              )}

              {entry ? (
                <span className="hidden text-right text-sm tabular-nums text-muted-foreground sm:block">
                  {entry.bedtime} → {entry.wakeTime}
                </span>
              ) : (
                <span className="hidden sm:block" />
              )}

              <span className="flex w-24 items-center justify-end gap-1 whitespace-nowrap text-sm tabular-nums">
                {entry ? (
                  <>
                    <span className="font-medium text-foreground">{formatDuration(entry.durationHours)}</span>
                    <ChevronRight className="size-4 text-muted-foreground/50 transition group-hover:text-muted-foreground" />
                  </>
                ) : (
                  <span className="flex items-center gap-1 text-muted-foreground transition group-hover:text-foreground">
                    <Plus className="size-3.5" /> Log
                  </span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
