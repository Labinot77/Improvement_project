"use client";

import { ChevronRight, Plus } from "lucide-react";
import { useModal } from "@/providers/Modalprovider";
import { SLEEP_COLOR, TARGET_HOURS } from "@/constants/sleep/main";
import { CARD } from "@/constants/ui";
import { formatDuration, nightLabel, type recentNights } from "@/app/sleep/data/main";

type Night = ReturnType<typeof recentNights>[number];
const MAX_HOURS = 12; // full bar width

// The last two weeks as a list: tap a night to edit it, or a gap to log it
export function RecentNights({ nights, usual }: { nights: Night[]; usual: { bedtime: string; wakeTime: string } }) {
  const { open } = useModal();

  return (
    <section className={`${CARD} p-6 sm:p-8`}>
      <h2 className="text-lg font-medium">Last two weeks</h2>
      <p className="mb-5 text-sm text-zinc-500">Tap a night to change it. The line marks your {TARGET_HOURS}h target.</p>

      <ul className="-mx-2">
        {nights.map(({ date, entry }) => (
          <li key={date}>
            <button
              type="button"
              onClick={() => open("sleep_form", entry ? { entry, defaults: usual } : { date, defaults: usual })}
              className="group grid w-full grid-cols-[6.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-white/[0.03] sm:grid-cols-[8rem_minmax(0,1fr)_9rem_auto]"
            >
              <span className={`truncate text-sm ${entry ? "text-zinc-300" : "text-zinc-600"}`}>{nightLabel(date)}</span>

              {entry ? (
                <span className="relative h-2 rounded-full bg-white/[0.05]">
                  <span
                    className="absolute inset-y-0 left-0 rounded-full"
                    style={{
                      width: `${Math.min(100, (entry.durationHours / MAX_HOURS) * 100)}%`,
                      background: SLEEP_COLOR,
                      opacity: entry.durationHours >= TARGET_HOURS ? 1 : 0.55,
                    }}
                  />
                  <span className="absolute -inset-y-1 w-px bg-white/30" style={{ left: `${(TARGET_HOURS / MAX_HOURS) * 100}%` }} />
                </span>
              ) : (
                <span className="h-2 rounded-full border border-dashed border-white/10" />
              )}

              {entry ? (
                <span className="hidden text-right text-sm tabular-nums text-zinc-500 sm:block">
                  {entry.bedtime} → {entry.wakeTime}
                </span>
              ) : (
                <span className="hidden sm:block" />
              )}

              <span className="flex w-16 items-center justify-end gap-1 text-sm tabular-nums">
                {entry ? (
                  <>
                    <span className="font-medium text-zinc-100">{formatDuration(entry.durationHours)}</span>
                    <ChevronRight className="size-4 text-zinc-700 transition group-hover:text-zinc-400" />
                  </>
                ) : (
                  <span className="flex items-center gap-1 text-zinc-500 transition group-hover:text-zinc-200">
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
