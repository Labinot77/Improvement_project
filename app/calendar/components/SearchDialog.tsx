"use client";

import { useEffect, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { KIND_META } from "@/constants/calendar";
import { search } from "@/app/calendar/actions/main";
import { toDate } from "@/app/calendar/data/main";
import type { SearchHit } from "@/app/calendar/store/main";

const GROUPS: { kind: SearchHit["kind"]; label: string }[] = [
  { kind: "task", label: "Tasks" },
  { kind: "event", label: "Events" },
  { kind: "activity", label: "Workouts" },
  { kind: "journal", label: "Journal" },
  { kind: "lesson", label: "Lessons" },
];

/** Search every section (any date); picking a result jumps to that day and opens it. */
export function SearchDialog({ open, onOpenChange, onPick }: { open: boolean; onOpenChange: (o: boolean) => void; onPick: (date: string) => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return; // results below are hidden until there are 2+ letters
    const t = setTimeout(
      () =>
        startTransition(async () => {
          try {
            setHits(await search(term));
            setFailed(false);
          } catch {
            setHits([]);
            setFailed(true);
          }
        }),
      220,
    );
    return () => clearTimeout(t);
  }, [q]);

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title="Search the calendar" description="Tasks, events, workouts, journal entries and lessons" shouldFilter={false}>
      <CommandInput value={q} onValueChange={setQ} placeholder="Search tasks, events, workouts, journal, lessons…" />
      <CommandList>
        {pending && (
          <div className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" /> Searching…
          </div>
        )}
        <CommandEmpty>{q.trim().length < 2 ? "Type at least 2 letters." : pending ? " " : failed ? "Search isn't available right now. Try again." : "No matches."}</CommandEmpty>
        {GROUPS.map((g) => {
          const list = q.trim().length < 2 ? [] : hits.filter((h) => h.kind === g.kind);
          if (!list.length) return null;
          return (
            <CommandGroup key={g.kind} heading={g.label}>
              {list.map((h) => (
                <CommandItem
                  key={`${h.kind}:${h.id}`}
                  value={`${h.kind}:${h.id}`}
                  onSelect={() => {
                    onOpenChange(false);
                    setQ("");
                    onPick(h.date);
                  }}
                  className="items-start gap-3 py-2"
                >
                  <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: KIND_META[h.kind].color }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{h.title}</span>
                    {h.detail && <span className="block truncate text-xs text-muted-foreground">{h.detail}</span>}
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {toDate(h.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          );
        })}
      </CommandList>
    </CommandDialog>
  );
}
