"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Monitor, Moon, Plus, Settings, Sun } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { NAV } from "@/constants/Sidebar";
import { useQuickAdd } from "@/app/components/useQuickAdd";
import { useThemeSwitch } from "@/providers/ThemeProvider";
import { useModal } from "@/providers/Modalprovider";

const CommandContext = createContext<() => void>(() => {});
/** Opens the command palette (also ⌘K / Ctrl+K anywhere). */
export const useCommandMenu = () => useContext(CommandContext);

const OPEN_EVENT = "open-command-menu";
/** Opens the palette from places rendered outside its context (e.g. the phone's More sheet) */
export const openCommandMenu = () => window.dispatchEvent(new Event(OPEN_EVENT));

// ⌘K palette: jump to a section, create something, or switch theme
export function CommandMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const actions = useQuickAdd();
  const { switchTo } = useThemeSwitch();
  const show = useCallback(() => setOpen(true), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);

  // Close first so the palette's focus trap is gone before a sheet opens
  const modal = useModal();
  const run = (fn: () => void) => {
    setOpen(false);
    window.setTimeout(fn, 80);
  };

  return (
    <CommandContext.Provider value={show}>
      {children}
      <CommandDialog open={open} onOpenChange={setOpen} title="Command palette" description="Jump to a section or create something">
        <CommandInput placeholder="Search sections and actions…" />
        <CommandList>
          <CommandEmpty>No results.</CommandEmpty>
          <CommandGroup heading="Go to">
            {NAV.map(({ title, href, icon: Icon }) => (
              <CommandItem key={href} value={`go ${title}`} onSelect={() => run(() => router.push(href))}>
                <Icon />
                {title}
              </CommandItem>
            ))}
            <CommandItem value="go settings" onSelect={() => run(() => modal.open("settings", {}))}>
              <Settings />
              Settings
            </CommandItem>
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Create">
            {actions.map((a) => (
              <CommandItem key={a.href} value={`new ${a.label}`} onSelect={() => run(a.run)}>
                <Plus />
                New {a.label.toLowerCase()}
                <a.icon className="ml-auto text-muted-foreground" />
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Theme">
            <CommandItem value="theme light" onSelect={() => run(() => switchTo("light"))}>
              <Sun /> Light
            </CommandItem>
            <CommandItem value="theme dark" onSelect={() => run(() => switchTo("dark"))}>
              <Moon /> Dark
            </CommandItem>
            <CommandItem value="theme system" onSelect={() => run(() => switchTo("system"))}>
              <Monitor /> System
              <CommandShortcut>auto</CommandShortcut>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </CommandContext.Provider>
  );
}
