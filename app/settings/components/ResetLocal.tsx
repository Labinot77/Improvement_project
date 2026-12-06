"use client";

import { useState } from "react";
import { toast } from "@/lib/toast";
import { useThemeSwitch } from "@/providers/ThemeProvider";

/** Clears what this browser keeps locally (theme choice, daily intentions). Account data is untouched. */
export function ResetLocal() {
  const { switchTo } = useThemeSwitch();
  const [done, setDone] = useState(false);

  function reset() {
    try {
      Object.keys(localStorage)
        .filter((k) => k === "theme" || k.startsWith("intention:"))
        .forEach((k) => localStorage.removeItem(k));
    } catch {
      toast.error("This browser blocked access to its storage");
      return;
    }
    switchTo("system");
    setDone(true);
    toast.success("This browser's preferences were reset");
  }

  return (
    <button
      type="button"
      onClick={reset}
      disabled={done}
      className="inline-flex h-9 items-center rounded-lg border border-border px-3.5 text-sm font-medium transition-colors hover:bg-muted active:scale-[0.98] disabled:opacity-50"
    >
      {done ? "Done" : "Reset"}
    </button>
  );
}
