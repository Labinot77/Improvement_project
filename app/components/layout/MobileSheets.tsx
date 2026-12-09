"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, ChevronRight, LogIn, LogOut, Plus, Search, Settings, User } from "lucide-react";
import { useNotifications } from "@/app/components/notifications/NotificationsProvider";
import { ModalBody, ModalHeader } from "@/app/components/Modal";
import { useQuickAdd } from "@/app/components/useQuickAdd";
import { useModal } from "@/providers/Modalprovider";
import { NAV_GROUPS } from "@/constants/Sidebar";
import { cn } from "@/lib/utils";
import { AccountAvatar, useAccount } from "./AccountMenu";
import { openCommandMenu } from "./CommandMenu";
import { ThemeToggle } from "./ThemeToggle";

/*
 * The phone's two bottom-bar sheets. Both are regular drawers from the modal provider
 * ("quick_create" and "more_menu"), so they stack, step back and answer the Back button
 * exactly like every other drawer in the app.
 */

type SheetProps = { open?: boolean; onOpenChange: (open: boolean) => void };

/** Sections that have their own tab in the bottom bar (the rest are under More) */
export const TAB_HREFS = ["/main", "/progress", "/trading"];

const ROW = "flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors active:bg-muted";
const GROUP = "overflow-hidden rounded-xl border border-border bg-card divide-y divide-border";
const ICON = "grid size-8 shrink-0 place-items-center rounded-lg bg-primary/12 text-brand [&_svg]:size-[18px]";

/* ---------------------------------- Create ---------------------------------- */

/**
 * Everything you can create, one tap each. The chosen form opens on top of this sheet: Back
 * returns here, and saving closes both (the provider collapses this sheet after a save).
 */
export function QuickCreate() {
  const pathname = usePathname();
  const actions = useQuickAdd();
  // The current section's action comes first
  const here = actions.find((a) => pathname.startsWith(a.href));
  const ordered = here ? [here, ...actions.filter((a) => a !== here)] : actions;

  return (
    <>
      <ModalHeader icon={<Plus />} title="Create" subtitle="Add something to any part of your life." />
      <ModalBody>
        <ul className="grid grid-cols-3 gap-2.5">
          {ordered.map((a) => (
            <li key={a.href}>
              <button
                type="button"
                onClick={a.run}
                className={cn(
                  "flex aspect-[1.05] w-full flex-col items-center justify-center gap-2 rounded-2xl border bg-card px-2 text-center transition active:scale-[0.97]",
                  a === here ? "border-[color-mix(in_oklab,var(--primary)_45%,transparent)] shadow-card" : "border-border",
                )}
              >
                <span className="grid size-11 place-items-center rounded-xl [&_svg]:size-[22px]" style={{ color: a.color, background: `color-mix(in oklab, ${a.color} 14%, transparent)` }}>
                  <a.icon />
                </span>
                <span className="text-sm font-medium leading-tight">{a.label}</span>
                {a === here && <span className="-mt-1.5 text-2xs text-muted-foreground">This page</span>}
              </button>
            </li>
          ))}
        </ul>
      </ModalBody>
    </>
  );
}

/* ----------------------------------- More ----------------------------------- */

/** Everything the old top bar and tab bar held that isn't a tab: sections, search, account, appearance */
export function MoreMenu({ onOpenChange }: SheetProps) {
  const pathname = usePathname();
  const { open } = useModal();
  const { isLoggedIn, name, email, signOut, signingOut } = useAccount();
  const close = () => onOpenChange(false);
  const notifications = useNotifications();
  const is = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const groups = NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !TAB_HREFS.includes(i.href)) })).filter((g) => g.items.length);

  return (
    <>
      <ModalHeader icon={<User />} title="More" subtitle="Every section, search and your account." />
      <ModalBody className="space-y-5">
        {/* Account */}
        <div className={GROUP}>
          <div className="flex items-center gap-3 px-4 py-3">
            <AccountAvatar className="size-10 border border-border" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-md font-medium">{isLoggedIn ? name : "Not signed in"}</p>
              {email && <p className="truncate text-xs text-muted-foreground">{email}</p>}
            </div>
            {isLoggedIn ? (
              <button type="button" onClick={() => open("profile", {})} className="h-9 rounded-lg px-3 text-sm font-medium text-brand active:bg-muted">
                Profile
              </button>
            ) : (
              <button type="button" onClick={() => open("login", {})} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-brand active:bg-muted">
                <LogIn className="size-4" /> Sign in
              </button>
            )}
          </div>
        </div>

        {/* Notifications */}
        {notifications.state && (
          <button type="button" onClick={() => open("notifications", {})} className="flex h-11 w-full items-center gap-2.5 rounded-xl bg-muted px-3.5 text-md">
            <Bell className="size-[18px] text-muted-foreground" />
            <span className="flex-1 text-left">Notifications</span>
            {notifications.unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-destructive px-1.5 text-2xs font-semibold text-white">{notifications.unread}</span>}
            <ChevronRight className="size-4 text-muted-foreground" />
          </button>
        )}

        {/* Search: the command palette (sections and actions) */}
        <button
          type="button"
          onClick={() => {
            close();
            window.setTimeout(openCommandMenu, 120); // after the sheet's focus trap is gone
          }}
          className="flex h-11 w-full items-center gap-2.5 rounded-xl bg-muted px-3.5 text-md text-muted-foreground"
        >
          <Search className="size-[18px]" /> Search sections and actions
        </button>

        {groups.map((g) => (
          <section key={g.label}>
            <h3 className="mb-1.5 px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">{g.label}</h3>
            <ul className={GROUP}>
              {g.items.map(({ title, href, icon: Icon }) => (
                <li key={href}>
                  <Link href={href} onClick={close} aria-current={is(href) ? "page" : undefined} className={cn(ROW, is(href) && "bg-muted/60")}>
                    <span className={ICON}>
                      <Icon />
                    </span>
                    <span className="min-w-0 flex-1 text-md font-medium">{title}</span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground/70" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}

        <section>
          <h3 className="mb-1.5 px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">App</h3>
          <ul className={GROUP}>
            <li className="flex min-h-14 items-center justify-between gap-3 px-4 py-2.5">
              <span className="text-md font-medium">Appearance</span>
              <ThemeToggle className="w-44" />
            </li>
            <li>
              <button type="button" onClick={() => open("settings", {})} aria-haspopup="dialog" className={cn(ROW, "w-full text-left")}>
                <span className={ICON}>
                  <Settings />
                </span>
                <span className="min-w-0 flex-1 text-md font-medium">Settings</span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground/70" />
              </button>
            </li>
            {isLoggedIn && (
              <li>
                <button type="button" onClick={signOut} disabled={signingOut} className={cn(ROW, "text-destructive disabled:opacity-60")}>
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-destructive/10 [&_svg]:size-[18px]">
                    <LogOut />
                  </span>
                  <span className="text-md font-medium">{signingOut ? "Signing out…" : "Sign out"}</span>
                </button>
              </li>
            )}
          </ul>
        </section>
      </ModalBody>
    </>
  );
}
