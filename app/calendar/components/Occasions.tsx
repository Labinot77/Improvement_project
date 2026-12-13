"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { differenceInCalendarDays } from "date-fns";
import { Cake, ChevronRight, Plus, Trash2 } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Modal, ModalBody, ModalButton, ModalField, ModalFooter, ModalHeader, fieldInvalid, modalField, modalTextarea, useAutoFocus } from "@/app/components/Modal";
import { useModal } from "@/providers/Modalprovider";
import { KIND_META, OCCASION_KINDS, OCCASION_META } from "@/constants/calendar";
import { nextOccurrence, occasionNote, toDate } from "@/app/calendar/data/main";
import { removeOccasion, saveOccasion } from "@/app/calendar/actions/main";
import { EXPAND, LIST_ITEM } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { Occasion, OccasionKind } from "@/types/calendar";

const COLOR = KIND_META.occasion.color;
const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleDateString("en-GB", { month: "long" }));
const daysIn = (month: number) => (month === 2 ? 29 : [4, 6, 9, 11].includes(month) ? 30 : 31);
const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/** "Today", "Tomorrow", "In 12 days" */
export function untilLabel(date: string, today: string) {
  const n = differenceInCalendarDays(toDate(date), toDate(today));
  return n === 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`;
}

/** Upcoming occasions from today, soonest first (one-offs that have passed drop out) */
export function upcomingOccasions(list: Occasion[], today: string) {
  return list
    .map((o) => ({ o, next: nextOccurrence(o, today) }))
    .filter((x): x is { o: Occasion; next: string } => !!x.next)
    .sort((a, b) => a.next.localeCompare(b.next));
}

/* -------------------------------------------------------------------------- */
/*  Add / edit form (opened through the modal provider as "occasion_form")    */
/* -------------------------------------------------------------------------- */

type FormProps = { onOpenChange: (open: boolean) => void; occasion?: Occasion; date?: string };

export function OccasionModal({ onOpenChange, occasion, date }: FormProps) {
  const autoFocus = useAutoFocus();
  const { setDismissLocked, open } = useModal();
  const start = date ? toDate(date) : new Date();
  const [title, setTitle] = useState(occasion?.title ?? "");
  const [kind, setKind] = useState<OccasionKind>(occasion?.kind ?? "birthday");
  const [month, setMonth] = useState(occasion?.month ?? start.getMonth() + 1);
  const [day, setDay] = useState(occasion?.day ?? start.getDate());
  const [knowYear, setKnowYear] = useState(occasion ? occasion.year !== null : false);
  const [year, setYear] = useState(String(occasion?.year ?? ""));
  const [yearly, setYearly] = useState(occasion?.yearly ?? true);
  const [description, setDescription] = useState(occasion?.description ?? "");
  const [touched, setTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const y = Number(year);
  const titleError = !title.trim() ? "Give it a name." : null;
  const yearError = !knowYear
    ? null
    : !/^\d{4}$/.test(year) || y < 1900 || y > 2200
      ? "Enter a year like 1994."
      : month === 2 && day === 29 && !isLeap(y)
        ? `${y} has no 29 February.`
        : null;

  async function run(task: () => Promise<{ error?: string }>) {
    setPending(true);
    setError(null);
    setDismissLocked(true);
    try {
      const res = await task();
      if (res.error) setError(res.error);
      else onOpenChange(false);
    } catch {
      setError("Couldn't reach the server. Try again.");
    } finally {
      setPending(false);
      setDismissLocked(false);
    }
  }

  function save() {
    setTouched(true);
    if (titleError || yearError) return;
    run(() =>
      saveOccasion(occasion?.id ?? null, {
        title,
        description,
        kind,
        month,
        day: Math.min(day, daysIn(month)),
        year: knowYear ? y : null,
        // Without a year it can only repeat
        yearly: knowYear ? yearly : true,
      }),
    );
  }

  const note = knowYear && !yearError && yearly ? occasionNote({ ...(occasion as Occasion), kind, month, day, year: y, yearly }, new Date().getFullYear()) : undefined;

  return (
    <>
      <ModalHeader
        icon={<Cake />}
        color={COLOR}
        title={occasion ? "Edit occasion" : "New birthday or occasion"}
        subtitle={yearly || !knowYear ? "Shows on the calendar every year." : "Shows once, on that date."}
      />

      <ModalBody>
        {/* Type */}
        <div role="radiogroup" aria-label="Type" className="grid grid-cols-2 gap-2">
          {OCCASION_KINDS.map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => setKind(k)}
              className={cn(
                "flex h-10 items-center justify-center gap-1.5 rounded-lg border text-sm transition-colors",
                kind === k ? "border-transparent font-medium text-foreground" : "border-border text-muted-foreground hover:text-foreground",
              )}
              style={kind === k ? { background: `color-mix(in oklab, ${COLOR} 16%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${COLOR} 45%, transparent)` } : undefined}
            >
              <span aria-hidden>{OCCASION_META[k].icon}</span> {OCCASION_META[k].label}
            </button>
          ))}
        </div>

        <ModalField label={kind === "birthday" ? "Whose birthday?" : "Name"} htmlFor="occ-title" error={touched ? titleError : null}>
          <input
            id="occ-title"
            autoFocus={autoFocus && !occasion}
            value={title}
            maxLength={120}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && save()}
            placeholder={kind === "birthday" ? "e.g. Mum" : kind === "anniversary" ? "e.g. Our wedding" : "e.g. New Year's Day"}
            aria-invalid={touched && !!titleError}
            className={cn(modalField, touched && titleError && fieldInvalid)}
          />
        </ModalField>

        <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
          <ModalField label="Month" htmlFor="occ-month">
            <select id="occ-month" value={month} onChange={(e) => setMonth(Number(e.target.value))} className={modalField}>
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          </ModalField>
          <ModalField label="Day" htmlFor="occ-day">
            <select id="occ-day" value={Math.min(day, daysIn(month))} onChange={(e) => setDay(Number(e.target.value))} className={modalField}>
              {Array.from({ length: daysIn(month) }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
          </ModalField>
        </div>
        {month === 2 && day === 29 && <p className="-mt-2 text-xs text-muted-foreground">In years without 29 February it shows on the 28th.</p>}

        <div className="space-y-4 rounded-lg border border-border p-3 sm:p-4">
          <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
            <span>
              <span className="block font-medium">{kind === "birthday" ? "I know the birth year" : "I know the year"}</span>
              <span className="block text-xs text-muted-foreground">{kind === "birthday" ? "Shows how old they turn" : "Shows how many years it's been"}</span>
            </span>
            <Switch checked={knowYear} onCheckedChange={setKnowYear} aria-label="Year known" />
          </label>
          <AnimatePresence initial={false}>
            {knowYear && (
              <motion.div {...EXPAND} className="overflow-hidden">
                <div className="space-y-4">
                  <ModalField label="Year" htmlFor="occ-year" error={touched ? yearError : null} hint={note}>
                    <input
                      id="occ-year"
                      inputMode="numeric"
                      maxLength={4}
                      value={year}
                      onChange={(e) => setYear(e.target.value.replace(/\D/g, ""))}
                      placeholder="e.g. 1994"
                      aria-invalid={touched && !!yearError}
                      className={cn(modalField, "tabular-nums", touched && yearError && fieldInvalid)}
                    />
                  </ModalField>
                  <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
                    <span>
                      <span className="block font-medium">Every year</span>
                      <span className="block text-xs text-muted-foreground">{yearly ? "Repeats on this date each year" : "Only in that year"}</span>
                    </span>
                    <Switch checked={yearly} onCheckedChange={setYearly} aria-label="Every year" />
                  </label>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <ModalField label={<>Note <span className="text-muted-foreground/75">(optional)</span></>} htmlFor="occ-note">
          <textarea id="occ-note" value={description} maxLength={1000} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="Gift ideas, plans…" className={modalTextarea} />
        </ModalField>
      </ModalBody>

      <ModalFooter
        cancel
        error={error}
        start={
          occasion && (
            <ModalButton
              variant="danger"
              icon
              aria-label="Delete occasion"
              disabled={pending}
              onClick={() =>
                open("confirm", {
                  title: "Delete occasion?",
                  description: `“${occasion.title}” will no longer show on the calendar.`,
                  confirmLabel: "Delete",
                  destructive: true,
                  onConfirm: () => run(() => removeOccasion(occasion.id)),
                })
              }
            >
              <Trash2 />
            </ModalButton>
          )
        }
      >
        <ModalButton accent={COLOR} loading={pending} onClick={save}>
          {pending ? "Saving…" : occasion ? "Save changes" : "Add"}
        </ModalButton>
      </ModalFooter>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  One row: icon, name, date, "Turns 30", days until                         */
/* -------------------------------------------------------------------------- */

export function OccasionRow({ o, next, today, onOpen }: { o: Occasion; next: string; today: string; onOpen: () => void }) {
  const d = toDate(next);
  const note = occasionNote(o, d.getFullYear());
  const soon = differenceInCalendarDays(d, toDate(today)) <= 7;
  return (
    <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted/60 active:bg-muted">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg text-base" style={{ background: `color-mix(in oklab, ${COLOR} 14%, transparent)` }} aria-hidden>
        {OCCASION_META[o.kind].icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{o.title}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {d.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}
          {note && ` · ${note}`}
          {!o.yearly && " · once"}
        </span>
      </span>
      <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-2xs font-medium tabular-nums", soon ? "text-foreground" : "text-muted-foreground")} style={soon ? { background: `color-mix(in oklab, ${COLOR} 18%, transparent)` } : undefined}>
        {untilLabel(next, today)}
      </span>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/*  Manage drawer: every occasion, soonest first, plus past one-offs          */
/* -------------------------------------------------------------------------- */

export function OccasionsDrawer({ open, onOpenChange, occasions, today }: { open: boolean; onOpenChange: (o: boolean) => void; occasions: Occasion[]; today: string }) {
  const modal = useModal();
  const upcoming = upcomingOccasions(occasions, today);
  const past = occasions.filter((o) => !nextOccurrence(o, today));
  return (
    <Modal open={open} onOpenChange={onOpenChange} size="md">
      <ModalHeader
        icon={<Cake />}
        color={COLOR}
        title="Birthdays & occasions"
        subtitle={occasions.length ? `${occasions.length} saved · they repeat every year on their own` : "Dates to remember, every year"}
      />
      <ModalBody className="space-y-4">
        {occasions.length > 0 && (
          <button
            type="button"
            onClick={() => modal.open("occasion_form", {})}
            className="flex w-full items-center gap-2 rounded-xl border border-dashed border-border px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
          >
            <Plus className="size-4" style={{ color: COLOR }} /> Add a birthday or occasion
          </button>
        )}
        {occasions.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-6 py-10 text-center">
            <span className="text-2xl" aria-hidden>
              🎂
            </span>
            <p className="text-md font-medium">No dates yet</p>
            <p className="max-w-64 text-sm text-muted-foreground">Add birthdays, anniversaries and other days you don&apos;t want to miss.</p>
            <ModalButton accent={COLOR} onClick={() => modal.open("occasion_form", {})} className="mt-2">
              <Plus className="size-4" /> Add the first one
            </ModalButton>
          </div>
        ) : (
          <ul>
            <AnimatePresence initial={false}>
              {upcoming.map(({ o, next }) => (
                <motion.li key={o.id} layout {...LIST_ITEM}>
                  <OccasionRow o={o} next={next} today={today} onOpen={() => modal.open("occasion_form", { occasion: o })} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
        {past.length > 0 && (
          <div>
            <p className="mb-1 px-2 text-xs font-medium text-muted-foreground">Past (one-time)</p>
            <ul>
              {past.map((o) => (
                <li key={o.id}>
                  <button type="button" onClick={() => modal.open("occasion_form", { occasion: o })} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left opacity-70 hover:bg-muted/60">
                    <span aria-hidden>{OCCASION_META[o.kind].icon}</span>
                    <span className="min-w-0 flex-1 truncate text-sm">{o.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {o.day} {MONTHS[o.month - 1].slice(0, 3)} {o.year}
                    </span>
                    <ChevronRight className="size-4 text-muted-foreground" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </ModalBody>
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/*  Side panel tile: the next few                                              */
/* -------------------------------------------------------------------------- */

export function OccasionsTile({ occasions, today, onManage }: { occasions: Occasion[]; today: string; onManage: () => void }) {
  const modal = useModal();
  const next = upcomingOccasions(occasions, today).slice(0, 4);
  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-card" aria-labelledby="occasions-title">
      <div className="flex items-center gap-1.5">
        <h2 id="occasions-title" className="flex flex-1 items-center gap-1.5 text-sm font-semibold">
          <Cake className="size-3.5" style={{ color: COLOR }} /> Birthdays & occasions
        </h2>
        <button type="button" onClick={() => modal.open("occasion_form", {})} className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Add a birthday or occasion">
          <Plus className="size-4" />
        </button>
      </div>
      {next.length ? (
        <ul className="-mx-2 mt-1.5">
          {next.map(({ o, next: d }) => (
            <li key={o.id}>
              <OccasionRow o={o} next={d} today={today} onOpen={() => modal.open("occasion_form", { occasion: o })} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 text-sm text-muted-foreground">No birthdays or special days saved yet.</p>
      )}
      <button type="button" data-touch onClick={onManage} className="mt-2 inline-flex items-center gap-0.5 text-xs font-medium text-brand hover:underline">
        {occasions.length ? `See all ${occasions.length}` : "Add dates"} <ChevronRight className="size-3.5" />
      </button>
    </section>
  );
}
