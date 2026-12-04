"use client";

import { Sparkles, Wand2, Waves } from "lucide-react";
import { setMotionPref, useMotionPref, useReducedMotionPref, type MotionPref } from "@/lib/motionPref";
import { cn } from "@/lib/utils";

const OPTIONS: { value: MotionPref; label: string; icon: typeof Sparkles }[] = [
  { value: "reduced", label: "Reduced", icon: Waves },
  { value: "full", label: "Full", icon: Sparkles },
  { value: "auto", label: "Automatic", icon: Wand2 },
];

/** Reduced / Full / Automatic. Applies at once, saved in this browser. */
export function MotionToggle({ className }: { className?: string }) {
  const pref = useMotionPref();
  const reduced = useReducedMotionPref();
  return (
    <div className={cn("space-y-1.5", className)}>
      <div role="radiogroup" aria-label="Motion" className="flex rounded-lg bg-muted p-0.5">
        {OPTIONS.map(({ value, label, icon: Icon }) => {
          const active = pref === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setMotionPref(value)}
              className={cn(
                "flex h-7 flex-1 items-center justify-center gap-1.5 rounded-md text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                active ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-3.5" />
              {label}
            </button>
          );
        })}
      </div>
      {pref === "auto" && <p className="text-xs text-muted-foreground sm:text-right">Your device asks for {reduced ? "less motion: reduced" : "standard motion: full"}</p>}
    </div>
  );
}
