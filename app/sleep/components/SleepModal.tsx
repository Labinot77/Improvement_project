"use client";

import { useState } from "react";
import { subDays } from "date-fns";
import { Moon, Sun, Trash2 } from "lucide-react";
import { ModalBody, ModalButton, ModalFooter, ModalHeader, modalTextarea, useAutoFocus } from "@/app/components/Modal";
import { useModal } from "@/providers/Modalprovider";
import { DEFAULT_WAKE, SLEEP_COLOR, TARGET_BEDTIME, TARGET_HOURS } from "@/constants/sleep/main";
import { formatDate, today } from "@/lib/mics/date";
import { calcDuration, formatDuration, nightLabel } from "@/app/sleep/data/main";
import type { SleepEntry } from "@/types/sleep";
import { TimeField } from "./TimeField";
import { useLogSleep } from "./useLogSleep";
import { DatePicker } from "@/components/ui/date-picker";

type Props = {
  onOpenChange: (open: boolean) => void;
  /** Night to log (the date you woke up). Defaults to last night. */
  date?: string;
  entry?: SleepEntry;
  /** Prefilled times for a new night, usually your average rhythm. */
  defaults?: { bedtime: string; wakeTime: string };
};

const yesterday = () => formatDate(subDays(new Date(), 1));

// Log or edit one night: pick the night, set two times, save
export function SleepModal({ onOpenChange, date: initialDate, entry, defaults }: Props) {
  // Focus the first field only with a mouse / trackpad (touch: no surprise keyboard)
  const autoFocus = useAutoFocus();
  const { setDismissLocked } = useModal();
  const [date, setDate] = useState(entry?.date ?? initialDate ?? today());
  const [bedtime, setBedtime] = useState(entry?.bedtime ?? defaults?.bedtime ?? TARGET_BEDTIME);
  const [wakeTime, setWakeTime] = useState(entry?.wakeTime ?? defaults?.wakeTime ?? DEFAULT_WAKE);
  const [notes, setNotes] = useState(entry?.notes ?? "");
  const [showNotes, setShowNotes] = useState(!!entry?.notes);
  const [pickDate, setPickDate] = useState(date !== today() && date !== yesterday());
  const { save, remove, pending, error } = useLogSleep(() => onOpenChange(false));

  const hours = bedtime && wakeTime ? calcDuration(bedtime, wakeTime) : 0;
  const lock = () => setDismissLocked(true);
  const unlock = () => setDismissLocked(false);

  const chip = (active: boolean) =>
    `h-9 rounded-lg px-3.5 text-sm transition ${
      active ? "bg-primary/15 text-brand ring-1 ring-primary/40" : "bg-foreground/[0.04] text-muted-foreground hover:text-foreground"
    }`;

  return (
    <>
      <ModalHeader
        icon={<Moon />}
        color={SLEEP_COLOR}
        title={entry ? "Edit night" : "Log a night"}
        subtitle={nightLabel(date)}
      />

      <ModalBody>
        {/* Which night (new entries only) */}
        {!entry && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={chip(!pickDate && date === today())} onClick={() => { setPickDate(false); setDate(today()); }}>
              Last night
            </button>
            <button type="button" className={chip(!pickDate && date === yesterday())} onClick={() => { setPickDate(false); setDate(yesterday()); }}>
              Night before
            </button>
            <button type="button" className={chip(pickDate)} onClick={() => setPickDate(true)}>
              Earlier…
            </button>
            {pickDate && (
              <DatePicker value={date} max={today()} onChange={setDate} aria-label="Morning you woke up" className="h-9 w-auto" />
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <TimeField id="sleep-bed" label={<><Moon className="size-3.5" /> Went to bed</>} value={bedtime} onChange={setBedtime} />
          <TimeField id="sleep-wake" label={<><Sun className="size-3.5" /> Woke up</>} value={wakeTime} onChange={setWakeTime} />
        </div>

        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            <span className="text-xl font-semibold tabular-nums text-foreground">{formatDuration(hours)}</span> of sleep
            <span className="text-muted-foreground/75"> · target {TARGET_HOURS}h</span>
          </p>
          <div className="h-1.5 overflow-hidden rounded-full bg-foreground/[0.06]">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, (hours / TARGET_HOURS) * 100)}%`, background: SLEEP_COLOR }}
            />
          </div>
        </div>

        {showNotes ? (
          <textarea
            autoFocus={autoFocus && !entry?.notes}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Anything worth remembering? Woke up a lot, late coffee…"
            rows={2}
            className={modalTextarea}
          />
        ) : (
          <button type="button" onClick={() => setShowNotes(true)} className="text-sm text-muted-foreground transition hover:text-foreground">
            + Add a note
          </button>
        )}
      </ModalBody>

      <ModalFooter cancel
        error={error}
        start={
          entry && (
            <ModalButton variant="danger" icon aria-label="Delete night" disabled={pending} onClick={() => remove(entry.id, lock, unlock)}>
              <Trash2 />
            </ModalButton>
          )
        }
      >
        <ModalButton accent={SLEEP_COLOR} loading={pending} onClick={() => save({ date, bedtime, wakeTime, notes }, lock, unlock)}>
          {pending ? "Saving…" : entry ? "Save changes" : "Save night"}
        </ModalButton>
      </ModalFooter>
    </>
  );
}
