"use client";

import { useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarPlus, Pencil, Repeat, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { DatePicker } from "@/components/ui/date-picker";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  FieldMessage,
  ModalBody,
  ModalButton,
  ModalField,
  ModalFooter,
  ModalHeader,
  fieldInvalid,
  modalField,
  modalSelect,
  modalSelectContent,
  modalTextarea,
} from "@/app/components/Modal";
import { useModal } from "@/providers/Modalprovider";
import { keepScroll } from "@/lib/keepScroll";
import { today } from "@/lib/mics/date";
import { cn } from "@/lib/utils";
import { EXPAND } from "@/lib/motion";
import { removeEvent, saveEvent } from "@/app/calendar/actions/main";
import { KIND_META } from "@/constants/calendar";
import { toDate } from "@/app/calendar/data/main";
import type { CalendarEvent, Recurrence } from "@/types/calendar";

type Props = {
  onOpenChange: (open: boolean) => void;
  /** Edit this event (for a repeating one, `occurrence` is the date you opened it from) */
  event?: CalendarEvent;
  occurrence?: string;
  /** Date for a new event */
  date?: string;
  /** Start time for a new event (clicked slot in the timeline) */
  start?: string;
};

const REPEAT_LABEL = (r: Recurrence, date: string) => {
  const d = toDate(date);
  if (r === "daily") return "Every day";
  if (r === "weekly") return `Every ${d.toLocaleDateString("en-GB", { weekday: "long" })}`;
  if (r === "monthly") return `Monthly on day ${d.getDate()}`;
  return "Does not repeat";
};

const plusHour = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return `${String(Math.min(23, h + 1)).padStart(2, "0")}:${String(h >= 23 ? 59 : m).padStart(2, "0")}`;
};

/** Create / edit a general event. Repeating events ask whether a change applies to one day or the whole series. */
export function EventModal({ onOpenChange, event, occurrence, date, start: startAt }: Props) {
  const { setDismissLocked } = useModal();
  const editing = !!event;
  const repeating = !!event && event.recurrence !== "none";

  const [title, setTitle] = useState(event?.title ?? "");
  const [notes, setNotes] = useState(event?.notes ?? "");
  const [day, setDay] = useState(repeating && occurrence ? occurrence : (event?.date ?? date ?? today()));
  const [endDate, setEndDate] = useState(event?.endDate ?? "");
  const [allDay, setAllDay] = useState(event?.allDay ?? false);
  const [start, setStart] = useState(event?.startTime ?? startAt ?? "09:00");
  const [end, setEnd] = useState(event?.endTime ?? (startAt ? plusHour(startAt) : "10:00"));
  const [recurrence, setRecurrence] = useState<Recurrence>(event?.recurrence ?? "none");
  const [until, setUntil] = useState(event?.recurrenceUntil ?? "");
  const [scope, setScope] = useState<"one" | "all">(repeating ? "one" : "all");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // When editing a whole series, the series keeps its first day
  const seriesEdit = repeating && scope === "all";
  const errors = {
    title: title.trim() ? null : "Give the event a name.",
    time: !allDay && (!start ? "Pick a start time." : end && end <= start ? "End must be after the start." : null),
    endDate: allDay && endDate && endDate < day ? "Can't end before it starts." : null,
    until: recurrence !== "none" && until && until < (seriesEdit ? event!.date : day) ? "Must be on or after the first day." : null,
  };
  const invalid = Object.values(errors).some(Boolean);

  function save() {
    setTouched(true);
    if (invalid || pending) return;
    setError(null);
    setDismissLocked(true);
    startTransition(async () => {
      try {
        const res = await keepScroll(() =>
          saveEvent(
            event?.id ?? null,
            {
              title,
              notes,
              date: seriesEdit ? event!.date : day,
              endDate: allDay && recurrence === "none" && endDate ? endDate : null,
              allDay,
              startTime: allDay ? null : start,
              endTime: allDay ? null : end || null,
              recurrence: scope === "one" && repeating ? "none" : recurrence,
              recurrenceUntil: recurrence === "none" ? null : until || null,
            },
            repeating ? scope : "all",
            occurrence,
          ),
        );
        if (res.error) return setError(res.error);
        onOpenChange(false);
        toast.success(editing ? "Event updated" : "Event added", { description: title.trim() });
      } catch {
        setError("Couldn't reach the server. Your event is still here, so try again.");
      } finally {
        setDismissLocked(false);
      }
    });
  }

  function remove(which: "one" | "following" | "all") {
    if (!event || pending) return;
    setDismissLocked(true);
    startTransition(async () => {
      try {
        const res = await keepScroll(() => removeEvent(event.id, which, occurrence ?? event.date));
        if (res.error) return setError(res.error);
        onOpenChange(false);
        toast.success(which === "all" ? "Event deleted" : "Occurrence removed", { description: event.title });
      } catch {
        setError("Couldn't delete the event. Try again.");
      } finally {
        setDismissLocked(false);
      }
    });
  }

  return (
    <>
      <ModalHeader
        icon={editing ? <Pencil /> : <CalendarPlus />}
        color={KIND_META.event.color}
        title={editing ? "Edit event" : "New event"}
        subtitle={repeating ? REPEAT_LABEL(event!.recurrence, event!.date) : "Appointments, plans and anything else with a date."}
      />

      <ModalBody>
        {repeating && (
          <div className="rounded-lg border border-border bg-muted/40 p-3">
            <p className="mb-2 flex items-center gap-1.5 text-sm font-medium">
              <Repeat className="size-3.5 text-muted-foreground" /> Change
            </p>
            <ToggleGroup type="single" value={scope} onValueChange={(v) => v && setScope(v as "one" | "all")} className="flex w-full gap-1.5" spacing={2} aria-label="Apply changes to">
              <ToggleGroupItem value="one" className="h-9 flex-1 rounded-lg border border-border text-xs data-[state=on]:border-primary/60 data-[state=on]:bg-primary/12">
                Only this day
              </ToggleGroupItem>
              <ToggleGroupItem value="all" className="h-9 flex-1 rounded-lg border border-border text-xs data-[state=on]:border-primary/60 data-[state=on]:bg-primary/12">
                All events
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
        )}

        <ModalField label="Title" htmlFor="ev-title" error={touched ? errors.title : null}>
          <input
            id="ev-title"
            autoFocus={!editing}
            value={title}
            maxLength={120}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Dentist, dinner with Sam…"
            aria-invalid={touched && !!errors.title}
            className={cn(modalField, touched && errors.title && fieldInvalid)}
          />
        </ModalField>

        <div className="grid gap-4 sm:grid-cols-2">
          <ModalField label={seriesEdit ? "Starts" : "Date"}>
            <DatePicker value={seriesEdit ? event!.date : day} onChange={setDay} disabled={seriesEdit} aria-label="Date" />
          </ModalField>
          <label className="flex cursor-pointer items-center justify-between gap-3 self-end rounded-lg border border-border px-3 py-2.5 text-sm">
            All day
            <Switch checked={allDay} onCheckedChange={setAllDay} aria-label="All day" />
          </label>
        </div>

        <AnimatePresence initial={false} mode="popLayout">
          {allDay ? (
            recurrence === "none" && (
              <motion.div key="end-date" {...EXPAND} className="overflow-hidden">
                <ModalField label={<>Ends <span className="text-muted-foreground/75">(optional, for multi-day)</span></>} error={touched ? errors.endDate : null}>
                  <DatePicker value={endDate || day} min={day} onChange={setEndDate} aria-label="End date" />
                </ModalField>
              </motion.div>
            )
          ) : (
            <motion.div key="times" {...EXPAND} className="overflow-hidden">
              <div className="grid grid-cols-2 gap-4">
                <ModalField label="Starts" htmlFor="ev-start">
                  <input id="ev-start" type="time" step={300} value={start} onChange={(e) => setStart(e.target.value)} className={cn(modalField, touched && errors.time && fieldInvalid)} />
                </ModalField>
                <ModalField label="Ends" htmlFor="ev-end">
                  <input id="ev-end" type="time" step={300} value={end} onChange={(e) => setEnd(e.target.value)} className={cn(modalField, touched && errors.time && fieldInvalid)} />
                </ModalField>
              </div>
              <FieldMessage error={touched ? errors.time : null} />
            </motion.div>
          )}
        </AnimatePresence>

        {!(repeating && scope === "one") && (
          <div className="grid gap-4 sm:grid-cols-2">
            <ModalField label="Repeat" htmlFor="ev-repeat">
              <Select value={recurrence} onValueChange={(v) => setRecurrence(v as Recurrence)}>
                <SelectTrigger id="ev-repeat" className={modalSelect}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className={modalSelectContent}>
                  {(["none", "daily", "weekly", "monthly"] as Recurrence[]).map((r) => (
                    <SelectItem key={r} value={r}>
                      {REPEAT_LABEL(r, seriesEdit ? event!.date : day)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </ModalField>
            {recurrence !== "none" && (
              <ModalField label={<>Until <span className="text-muted-foreground/75">(optional)</span></>} error={touched ? errors.until : null}>
                <DatePicker value={until || ""} min={seriesEdit ? event!.date : day} onChange={setUntil} aria-label="Repeat until" />
              </ModalField>
            )}
          </div>
        )}

        <ModalField label={<>Notes <span className="text-muted-foreground/75">(optional)</span></>} htmlFor="ev-notes">
          <textarea id="ev-notes" value={notes} maxLength={2000} rows={3} onChange={(e) => setNotes(e.target.value)} placeholder="Location, links, things to bring…" className={modalTextarea} />
        </ModalField>

        {/* Delete, with the right choices for a repeating event */}
        {editing && (
          <div className="border-t border-border pt-4">
            {!confirmDelete ? (
              <ModalButton variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setConfirmDelete(true)}>
                <Trash2 /> Delete event
              </ModalButton>
            ) : (
              <motion.div {...EXPAND} className="space-y-2 overflow-hidden">
                <p className="text-sm text-muted-foreground">{repeating ? "Delete which events?" : "Delete this event? This can't be undone."}</p>
                <div className="flex flex-wrap gap-2">
                  {repeating && (
                    <>
                      <ModalButton variant="danger" onClick={() => remove("one")} disabled={pending}>
                        Only this day
                      </ModalButton>
                      <ModalButton variant="danger" onClick={() => remove("following")} disabled={pending}>
                        This and later
                      </ModalButton>
                    </>
                  )}
                  <ModalButton variant="danger" onClick={() => remove("all")} disabled={pending}>
                    {repeating ? "All events" : "Delete"}
                  </ModalButton>
                  <ModalButton variant="ghost" onClick={() => setConfirmDelete(false)}>
                    Keep
                  </ModalButton>
                </div>
              </motion.div>
            )}
          </div>
        )}
      </ModalBody>

      <ModalFooter cancel error={error || (touched && invalid ? "Check the highlighted fields." : null)}>
        <ModalButton accent={KIND_META.event.color} onClick={save} loading={pending}>
          {pending ? "Saving…" : editing ? "Save changes" : "Add event"}
        </ModalButton>
      </ModalFooter>
    </>
  );
}
