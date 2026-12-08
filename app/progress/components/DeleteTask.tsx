"use client";

import { useState } from "react";
import { CalendarX2, Trash2 } from "lucide-react";
import { AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { describeRecurrence } from "@/lib/recurrence";
import { shortDate } from "./List";
import type { DeleteScope, TodoTask } from "@/types/Progress/progress";

/**
 * Deleting one occurrence of a recurring task: choose how much goes. Nothing beyond the choice
 * is touched; earlier occurrences and their ticks stay unless "Everything" is chosen.
 */
export function DeleteTaskModal({ onOpenChange, task, onConfirm }: { open: boolean; onOpenChange: (open: boolean) => void; task: TodoTask; onConfirm: (scope: DeleteScope) => void }) {
  const [scope, setScope] = useState<DeleteScope>("occurrence");
  const options: { value: DeleteScope; title: string; hint: string }[] = [
    { value: "occurrence", title: `Only ${shortDate(task.date)}`, hint: "The other occurrences stay." },
    { value: "following", title: `${shortDate(task.date)} and later`, hint: "Earlier occurrences and their ticks stay." },
    { value: "series", title: "Every occurrence", hint: "Deletes the recurring task and its history." },
  ];

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>Delete “{task.title}”?</AlertDialogTitle>
        <AlertDialogDescription>It repeats: {task.recurrence ? describeRecurrence(task.recurrence).toLowerCase() : "on a schedule"}. What should go?</AlertDialogDescription>
      </AlertDialogHeader>
      <div role="radiogroup" aria-label="What to delete" className="space-y-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={scope === o.value}
            onClick={() => setScope(o.value)}
            className={cn(
              "flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors",
              scope === o.value ? "border-destructive/60 bg-destructive/[0.06]" : "border-border hover:bg-muted/60",
            )}
          >
            <span className={cn("grid size-4 shrink-0 place-items-center rounded-full border", scope === o.value ? "border-destructive" : "border-muted-foreground/50")}>
              {scope === o.value && <span className="size-2 rounded-full bg-destructive" />}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-medium">{o.title}</span>
              <span className="block text-xs text-muted-foreground">{o.hint}</span>
            </span>
          </button>
        ))}
      </div>
      <AlertDialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button
          variant="destructive"
          onClick={() => {
            onConfirm(scope);
            onOpenChange(false);
          }}
        >
          {scope === "occurrence" ? <CalendarX2 /> : <Trash2 />}
          Delete
        </Button>
      </AlertDialogFooter>
    </>
  );
}
