"use client";

import { useState, useTransition } from "react";
import { Moon, Sun, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  ModalBody,
  ModalButton,
  ModalFooter,
  ModalHeader,
  modalField,
  modalLabel,
  modalTextarea,
} from "@/app/components/Modal";
import { keepScroll } from "@/lib/keepScroll";
import { useModal } from "@/providers/Modalprovider";
import { SLEEP_COLOR, TARGET_HOURS } from "@/constants/sleep/main";
import { today } from "@/lib/mics/date";
import { removeSleep, saveSleep } from "@/app/sleep/actions/main";
import { calcDuration, formatDuration } from "@/app/sleep/data/main";
import type { SleepEntry } from "@/types/sleep";

type Props = { onOpenChange: (open: boolean) => void; date?: string; entry?: SleepEntry };

// Modal: log or edit a night, with a live duration preview
export function SleepModal({ onOpenChange, date: initialDate, entry }: Props) {
  const { setDismissLocked } = useModal();
  const [date, setDate] = useState(entry?.date ?? initialDate ?? today());
  const [bedtime, setBedtime] = useState(entry?.bedtime ?? "23:00");
  const [wakeTime, setWakeTime] = useState(entry?.wakeTime ?? "07:00");
  const [notes, setNotes] = useState(entry?.notes ?? "");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const hours = bedtime && wakeTime ? calcDuration(bedtime, wakeTime) : 0;
  const pct = Math.min(100, (hours / TARGET_HOURS) * 100);

  // Run a server call with the modal locked, close on success
  function run(fn: () => Promise<{ error?: string } | void>) {
    setDismissLocked(true);
    startTransition(async () => {
      try {
        const res = await keepScroll(fn);
        if (res && res.error) return setError(res.error);
        onOpenChange(false);
      } catch {
        setError("Something went wrong. Try again.");
      } finally {
        setDismissLocked(false);
      }
    });
  }

  return (
    <>
      <ModalHeader
        icon={<Moon />}
        color={SLEEP_COLOR}
        title={entry ? "Edit night" : "Log a night"}
        subtitle="When did you fall asleep and wake up?"
      />

      <ModalBody>
        <label className="block">
          <span className={modalLabel}>Night of</span>
          <Input
            type="date"
            value={date}
            max={today()}
            disabled={!!entry}
            onChange={(e) => setDate(e.target.value)}
            className={modalField}
          />
        </label>

        <div className="grid grid-cols-2 gap-4">
          <label className="block">
            <span className={modalLabel}>
              <Moon className="size-3.5" /> Bedtime
            </span>
            <Input type="time" value={bedtime} onChange={(e) => setBedtime(e.target.value)} className={modalField} />
          </label>
          <label className="block">
            <span className={modalLabel}>
              <Sun className="size-3.5" /> Wake up
            </span>
            <Input type="time" value={wakeTime} onChange={(e) => setWakeTime(e.target.value)} className={modalField} />
          </label>
        </div>

        {/* Live preview against target */}
        <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-semibold tabular-nums">{formatDuration(hours)}</span>
            <span className="text-sm text-zinc-500">of {TARGET_HOURS}h target</span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
            <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: SLEEP_COLOR }} />
          </div>
        </div>

        <label className="block">
          <span className={modalLabel}>
            Notes <span className="text-zinc-600">(optional)</span>
          </span>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Dreams, wake-ups, caffeine, screens…"
            rows={3}
            className={modalTextarea}
          />
        </label>
      </ModalBody>

      <ModalFooter
        error={error}
        start={
          entry && (
            <ModalButton
              variant="danger"
              icon
              aria-label="Delete night"
              disabled={pending}
              onClick={() => run(() => removeSleep(entry.id))}
            >
              <Trash2 />
            </ModalButton>
          )
        }
      >
        <ModalButton
          accent={SLEEP_COLOR}
          disabled={pending}
          onClick={() => run(() => saveSleep({ date, bedtime, wakeTime, notes }))}
        >
          {pending ? "Saving…" : entry ? "Update night" : "Save night"}
        </ModalButton>
      </ModalFooter>
    </>
  );
}
