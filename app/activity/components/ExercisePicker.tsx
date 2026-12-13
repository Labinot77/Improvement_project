"use client";

import { useMemo, useState } from "react";
import { Check, ListPlus, Plus, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ModalBody, ModalButton, ModalFooter, ModalHeader, modalField, useAutoFocus } from "@/app/components/Modal";
import { useModal } from "@/providers/Modalprovider";
import { ACTIVITY_COLOR, MEASURE_LABEL } from "@/constants/fitness";
import { cn } from "@/lib/utils";
import type { Exercise } from "@/types/fitness";
import { TryingBadge } from "./ui";

type Props = {
  onOpenChange: (open: boolean) => void;
  exercises: Exercise[];
  /** Already in the workout */
  exclude: string[];
  onPick: (exercises: Exercise[]) => void;
};

/** Group by muscle (A–Z, "Other" last), names A–Z inside */
export function byMuscle(list: Exercise[]) {
  const groups = new Map<string, Exercise[]>();
  for (const x of list) {
    const k = x.muscle?.trim() || "Other";
    groups.set(k, [...(groups.get(k) ?? []), x]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a === "Other" ? 1 : b === "Other" ? -1 : a.localeCompare(b)))
    .map(([muscle, items]) => ({ muscle, items: items.sort((a, b) => a.name.localeCompare(b.name)) }));
}

/** Nested drawer: pick one or more exercises from your library, or create one by typing its name */
export function ExercisePicker({ onOpenChange, exercises: initial, exclude, onPick }: Props) {
  const { open } = useModal();
  const autoFocus = useAutoFocus();
  const [exercises, setExercises] = useState(initial);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string[]>([]);

  const q = query.trim().toLowerCase();
  const usable = exercises.filter((x) => x.status !== "archived");
  const matches = usable.filter((x) => !q || x.name.toLowerCase().includes(q) || x.muscle?.toLowerCase().includes(q) || x.equipment?.toLowerCase().includes(q));
  const groups = useMemo(() => byMuscle(matches), [matches]);
  const exact = exercises.some((x) => x.name.toLowerCase() === q);

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  // Create it in a drawer on top; once saved it's ticked here
  function create() {
    open("exercise_form", {
      name: query.trim(),
      onSaved: (x) => {
        setExercises((xs) => [...xs.filter((e) => e.id !== x.id), x]);
        setPicked((p) => (p.includes(x.id) ? p : [...p, x.id]));
        setQuery("");
      },
    });
  }

  function done() {
    const byId = new Map(exercises.map((x) => [x.id, x]));
    onPick(picked.map((id) => byId.get(id)!).filter(Boolean));
    onOpenChange(false);
  }

  return (
    <>
      <ModalHeader icon={<ListPlus />} color={ACTIVITY_COLOR} title="Add exercises" subtitle="Pick from your library, or type a new name to create it." />

      <ModalBody className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            autoFocus={autoFocus}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && q && !matches.length) create();
            }}
            placeholder="Search or create an exercise"
            aria-label="Search exercises"
            className={cn(modalField, "pl-9")}
          />
        </div>

        {q && !exact && (
          <button
            type="button"
            onClick={create}
            className="flex w-full cursor-pointer items-center gap-3 rounded-lg border border-dashed border-primary/50 px-3 py-3 text-left text-sm transition-colors hover:bg-primary/8"
          >
            <span className="grid size-8 place-items-center rounded-lg bg-primary/12 text-brand">
              <Plus className="size-4" />
            </span>
            <span>
              Create <span className="font-medium">“{query.trim()}”</span>
            </span>
          </button>
        )}

        {usable.length === 0 && !q ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Your library is empty. Type a name above to create your first exercise.</p>
        ) : (
          groups.map((g) => (
            <section key={g.muscle} aria-label={g.muscle}>
              <h3 className="mb-1.5 text-xs font-medium text-muted-foreground">{g.muscle}</h3>
              <ul className="space-y-1">
                {g.items.map((x) => {
                  const added = exclude.includes(x.id);
                  const on = picked.includes(x.id);
                  return (
                    <li key={x.id}>
                      <button
                        type="button"
                        disabled={added}
                        aria-pressed={on}
                        onClick={() => toggle(x.id)}
                        className={cn(
                          "flex w-full cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors disabled:cursor-default disabled:opacity-55",
                          on ? "border-primary/60 bg-primary/10" : "border-border hover:bg-muted",
                        )}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2 text-sm font-medium">
                            <span className="truncate">{x.name}</span>
                            {x.status === "trying" && <TryingBadge />}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {[MEASURE_LABEL[x.measure], x.equipment].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                        {added ? (
                          <span className="text-xs text-muted-foreground">Added</span>
                        ) : (
                          <span className={cn("grid size-5 place-items-center rounded-md border", on ? "border-transparent bg-gradient-brand text-primary-foreground" : "border-foreground/25")}>
                            {on && <Check className="size-3.5" strokeWidth={3} />}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
        {q && !matches.length && <p className="text-center text-sm text-muted-foreground">No exercise matches “{query.trim()}”.</p>}
      </ModalBody>

      <ModalFooter cancel>
        <ModalButton accent={ACTIVITY_COLOR} disabled={!picked.length} onClick={done}>
          {picked.length ? `Add ${picked.length} exercise${picked.length > 1 ? "s" : ""}` : "Add exercises"}
        </ModalButton>
      </ModalFooter>
    </>
  );
}
