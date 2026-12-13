"use client";

import { useMemo, useState } from "react";
import { Dumbbell, Plus, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useModal } from "@/providers/Modalprovider";
import { useToday } from "@/lib/today";
import { MEASURE_LABEL, muscleColor } from "@/constants/fitness";
import { CARD } from "@/constants/ui";
import { ago, exerciseStats, formatSet } from "@/app/activity/data/main";
import type { Activity, Exercise } from "@/types/fitness";
import { byMuscle } from "../ExercisePicker";
import { Empty, PRIMARY_BUTTON, TryingBadge } from "../ui";

type Props = { activities: Activity[]; exercises: Exercise[] };
const ALL = "__all";

/** Your exercise library: search, filter by muscle, tap one for its history */
export function ExercisesTab({ activities, exercises }: Props) {
  const today = useToday();
  const { open } = useModal();
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState(ALL);
  const [archived, setArchived] = useState(false);

  const stats = useMemo(() => exerciseStats(activities), [activities]);
  const shown = exercises.filter((x) => (archived ? x.status === "archived" : x.status !== "archived"));
  const muscles = [...new Set(shown.map((x) => x.muscle?.trim() || "Other"))].sort();
  const q = query.trim().toLowerCase();
  const matches = shown.filter(
    (x) => (muscle === ALL || (x.muscle?.trim() || "Other") === muscle) && (!q || x.name.toLowerCase().includes(q) || x.equipment?.toLowerCase().includes(q)),
  );
  const groups = byMuscle(matches);
  const archivedCount = exercises.filter((x) => x.status === "archived").length;

  const create = () => open("exercise_form", {});

  if (!exercises.length) {
    return (
      <section className={`${CARD} p-5 sm:p-6`}>
        <Empty
          icon={<Dumbbell />}
          action={
            <button type="button" onClick={create} className={PRIMARY_BUTTON}>
              <Plus /> New exercise
            </button>
          }
        >
          Your library is empty. Add the exercises you do, then pick them when you log a workout. You can also create one from inside a workout.
        </Empty>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-80">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search exercises" aria-label="Search exercises" className="h-10 pl-9" />
        </div>
        <div className="flex gap-2">
          <Select value={muscle} onValueChange={setMuscle}>
            <SelectTrigger aria-label="Muscle group" className="h-10 flex-1 sm:w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All muscles</SelectItem>
              {muscles.map((m) => (
                <SelectItem key={m} value={m}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {archivedCount > 0 && (
            <Tabs value={archived ? "archived" : "library"} onValueChange={(v) => { setArchived(v === "archived"); setMuscle(ALL); }}>
              <TabsList className="h-10">
                <TabsTrigger value="library">Library</TabsTrigger>
                <TabsTrigger value="archived">Archived</TabsTrigger>
              </TabsList>
            </Tabs>
          )}
        </div>
        <button type="button" onClick={create} className={`${PRIMARY_BUTTON} sm:ml-auto`}>
          <Plus /> New exercise
        </button>
      </div>

      {groups.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">{archived ? "Nothing archived." : "No exercise matches."}</p>
      ) : (
        groups.map((g) => (
          <section key={g.muscle} aria-labelledby={`m-${g.muscle}`}>
            <h2 id={`m-${g.muscle}`} className="mb-2 flex items-center gap-2 text-sm font-medium">
              <span className="size-2 rounded-full" style={{ background: g.muscle === "Other" ? "var(--muted-foreground)" : muscleColor(g.muscle) }} aria-hidden />
              {g.muscle}
              <span className="font-normal text-muted-foreground">{g.items.length}</span>
            </h2>
            <ul className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">
              {g.items.map((x) => {
                const s = stats.get(x.id);
                return (
                  <li key={x.id}>
                    <button
                      type="button"
                      onClick={() => open("exercise_detail", { exercise: x, activities })}
                      className={`${CARD} flex w-full cursor-pointer flex-col gap-1 p-4 text-left transition-colors hover:bg-muted/50`}
                    >
                      <span className="flex items-center gap-2 font-medium">
                        <span className="truncate">{x.name}</span>
                        {x.status === "trying" && <TryingBadge />}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">{[MEASURE_LABEL[x.measure], x.equipment].filter(Boolean).join(" · ")}</span>
                      <span className="mt-1 truncate text-sm tabular-nums text-muted-foreground">
                        {s
                          ? [`${s.sessions} session${s.sessions > 1 ? "s" : ""}`, s.best ? `best ${formatSet(s.best.set, x.measure)}` : null, s.lastDate ? ago(s.lastDate, today) : null].filter(Boolean).join(" · ")
                          : "Not logged yet"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
