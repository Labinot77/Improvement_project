"use client";

import { ThemeProvider as NextThemes, useTheme } from "next-themes";
import { MotionConfig } from "motion/react";
import { SPRING } from "@/lib/motion";
import type { ReactNode } from "react";
import { useMotionPref } from "@/lib/motionPref";

// Light / dark / system, stored per browser (the class goes on <html>).
// Motion animations follow the Motion setting (auto = the device's "reduce motion").
export function ThemeProvider({ children }: { children: ReactNode }) {
  const motion = useMotionPref();
  return (
    <NextThemes attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange={false}>
      <MotionConfig reducedMotion={motion === "reduced" ? "always" : motion === "full" ? "never" : "user"} transition={SPRING}>
        {children}
      </MotionConfig>
    </NextThemes>
  );
}

// Switch theme with a short colour cross-fade
export function useThemeSwitch() {
  const { theme, resolvedTheme, setTheme } = useTheme();

  function switchTo(next: "light" | "dark" | "system") {
    const root = document.documentElement;
    root.classList.add("theme-transition");
    setTheme(next);
    window.setTimeout(() => root.classList.remove("theme-transition"), 250);
  }

  return { theme, resolvedTheme, switchTo };
}
