import { Trophy } from "lucide-react";
import { CARD } from "@/constants/ui";
import type { personalRecords } from "@/app/activity/data/main";

// Best estimated 1RM per exercise; recent ones get a badge
export function Records({ records }: { records: ReturnType<typeof personalRecords> }) {
  return (
    <section className={`${CARD} p-6 sm:p-8`}>
      <h2 className="flex items-center gap-2 text-lg font-medium">
        <Trophy className="size-4 text-brand" /> Personal records
      </h2>
      <p className="text-sm text-muted-foreground">Best estimated 1RM per lift</p>
      {records.length === 0 ? (
        <p className="py-12 text-center text-muted-foreground">Your records will show up here.</p>
      ) : (
        <ul className="mt-5 max-h-80 space-y-2 overflow-y-auto pr-1">
          {records.map((r) => (
            <li key={r.exercise} className="flex items-center gap-3 rounded-xl bg-foreground/[0.02] px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-foreground">
                  {r.exercise}
                  {r.isNew && <span className="ml-2 rounded-md bg-primary/15 px-2 py-0.5 text-[10px] font-medium text-brand">NEW</span>}
                </p>
                <p className="text-xs text-muted-foreground">
                  {r.weightKg}kg × {r.reps} ·{" "}
                  {new Date(`${r.date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                </p>
              </div>
              <span className="shrink-0 text-lg font-semibold tabular-nums">{r.e1rm}kg</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
