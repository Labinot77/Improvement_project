"use client";

import { useState, useTransition } from "react";
import { keepScroll } from "@/lib/keepScroll";
import { removeSleep, saveSleep } from "@/app/sleep/actions/main";
import { toast } from "@/lib/toast";

type Night = { date: string; bedtime: string; wakeTime: string; notes?: string };

// Save / delete a night with pending + error state (page stays where it's scrolled)
export function useLogSleep(onDone?: () => void) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function run(fn: () => Promise<{ error?: string } | void>, before?: () => void, after?: () => void, done?: string) {
    setError("");
    before?.();
    startTransition(async () => {
      try {
        const res = await keepScroll(fn);
        if (res && res.error) return setError(res.error);
        onDone?.();
        if (done) toast.success(done);
      } catch {
        setError("Something went wrong. Try again.");
      } finally {
        after?.();
      }
    });
  }

  return {
    pending,
    error,
    save: (n: Night, before?: () => void, after?: () => void) =>
      run(() => saveSleep({ ...n, notes: n.notes ?? "" }), before, after, "Night saved"),
    remove: (id: string, before?: () => void, after?: () => void) => run(() => removeSleep(id), before, after, "Night deleted"),
  };
}
