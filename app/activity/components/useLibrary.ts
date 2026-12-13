"use client";

import { useCallback, useEffect, useState } from "react";
import { loadLibrary } from "@/app/activity/actions/main";
import type { Exercise, LastSets, WorkoutTemplate } from "@/types/fitness";

type Library = { exercises: Exercise[]; last: LastSets; templates: WorkoutTemplate[] };

/**
 * The exercise library for a drawer, loaded when it opens (drawers open from any page).
 * `add` puts an exercise created inside the drawer into the list straight away.
 */
export function useLibrary() {
  const [data, setData] = useState<Library | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    loadLibrary()
      .then((res) => {
        if (!alive) return;
        if (res.error) setError(res.error);
        else {
          setError("");
          setData({ exercises: res.exercises, last: res.last, templates: res.templates });
        }
      })
      .catch(() => alive && setError("Couldn't load your exercises."));
    return () => {
      alive = false;
    };
  }, [attempt]);

  const add = useCallback((x: Exercise) => {
    setData((d) => (d ? { ...d, exercises: [...d.exercises.filter((e) => e.id !== x.id), x].sort((a, b) => a.name.localeCompare(b.name)) } : d));
  }, []);

  return { data, error, retry: () => setAttempt((n) => n + 1), add };
}
