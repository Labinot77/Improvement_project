"use client";

import { ThemeProvider as NextThemes, useTheme } from "next-themes";
import type { ReactNode } from "react";

// Light / dark / system, stored per browser. The class goes on <html>.
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemes attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange={false}>
      {children}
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
