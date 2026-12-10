"use client";

import { SkeletonRows } from "@/app/components/loading";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Bell, BellOff, CalendarDays, Check, CheckCheck, Clock, Settings2, Trash2, X } from "lucide-react";
import { ModalBody, ModalButton, ModalFooter, ModalHeader } from "@/app/components/Modal";
import { useModal } from "@/providers/Modalprovider";
import { LIST_ITEM } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { FRESH_MS } from "@/constants/notifications";
import { useNotifications } from "./NotificationsProvider";
import type { AppNotification } from "@/types/notifications";

/** The bell: opens the notification centre; a dot and count for unread ones */
export function NotificationBell({ className }: { className?: string }) {
  const { unread, state } = useNotifications();
  const { open } = useModal();
  if (!state) return null;
  const muted = !state.settings.enabled;
  return (
    <button
      type="button"
      onClick={() => open("notifications", {})}
      aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
      className={cn("relative grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground", className)}
    >
      {muted ? <BellOff className="size-[18px]" /> : <Bell className="size-[18px]" />}
      <AnimatePresence>
        {unread > 0 && (
          <motion.span
            key="badge"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-background"
          >
            {unread > 99 ? "99+" : unread}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}

const time = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86_400_000);
  const hm = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === today.toDateString()) return `Today ${hm}`;
  if (d.toDateString() === yesterday.toDateString()) return `Yesterday ${hm}`;
  return `${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })} ${hm}`;
};

/** Missed: came due while nothing could deliver it (or still undelivered long after) */
const isMissed = (n: AppNotification) => n.status === "missed" || (n.status === "pending" && Date.now() - Date.parse(n.fireAt) > FRESH_MS);

/** The notification centre: reminders that came due (missed ones marked), and what's coming up */
export function NotificationCenter({ onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { state, ready, markRead, dismiss } = useNotifications();
  const { open } = useModal();
  const router = useRouter();
  const items = state?.items ?? [];
  const unread = items.filter((n) => !n.readAt);
  const earlier = items.filter((n) => n.readAt);
  const upcoming = state?.upcoming ?? [];
  const muted = state && !state.settings.enabled;

  function go(url: string, n?: AppNotification) {
    if (n && !n.readAt) markRead([n.id]);
    onOpenChange(false);
    router.push(url);
  }

  const row = (n: AppNotification) => {
    const missed = isMissed(n);
    return (
      <motion.li key={n.id} layout {...LIST_ITEM} className={cn("group relative flex gap-3 rounded-xl px-3 py-2.5", !n.readAt && "bg-primary/[0.05]")}>
        <span
          className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg", missed ? "bg-[color-mix(in_oklab,var(--warning,#d97706)_15%,transparent)] text-[var(--warning,#d97706)]" : n.status === "muted" ? "bg-muted text-muted-foreground" : "bg-primary/12 text-brand")}
          aria-hidden
        >
          {missed ? <Clock className="size-4" /> : n.status === "muted" ? <BellOff className="size-4" /> : <Bell className="size-4" />}
        </span>
        <div className="min-w-0 flex-1">
          <button type="button" onClick={() => go(n.url, n)} className="block w-full text-left">
            <span className="flex items-center gap-2">
              {!n.readAt && <span className="size-1.5 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
              <span className="truncate text-sm font-medium">{n.title}</span>
            </span>
            <span className="block truncate text-xs text-muted-foreground">
              {[n.body, time(n.fireAt), missed ? "Missed" : n.status === "muted" ? "While muted" : null].filter(Boolean).join(" · ")}
            </span>
          </button>
          <div className="mt-1 flex flex-wrap gap-1">
            {n.taskDate && (
              <button type="button" onClick={() => go(`/calendar?date=${n.taskDate}&open=1`, n)} className={CHIP}>
                <CalendarDays className="size-3" /> Calendar day
              </button>
            )}
            <button type="button" onClick={() => markRead([n.id], !n.readAt)} className={CHIP}>
              <Check className="size-3" /> {n.readAt ? "Mark unread" : "Mark read"}
            </button>
          </div>
        </div>
        <button type="button" onClick={() => dismiss([n.id])} aria-label={`Dismiss “${n.title}”`} className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
          <X className="size-4" />
        </button>
      </motion.li>
    );
  };

  return (
    <>
      <ModalHeader icon={<Bell />} title="Notifications" subtitle={!state ? (ready ? "Sign in to see your notifications." : "Loading…") : muted ? "Muted: reminders are kept here, without pop-ups or sounds." : unread.length ? `${unread.length} unread` : "You're all caught up."} />
      <ModalBody className="space-y-5">
        {!state && !ready ? (
          // Not loaded yet: the shape of the list, not a wrong "sign in" message
          <SkeletonRows count={4} lead="size-8 rounded-lg" className="divide-y-0" rowClassName="py-2.5" />
        ) : !state ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Sign in to see your notifications.</p>
        ) : (
          <>
            {upcoming.length > 0 && (
              <section>
                <h3 className={HEADING}>Coming up</h3>
                <ul className="space-y-0.5">
                  {upcoming.slice(0, 5).map((u) => (
                    <li key={u.key}>
                      <button type="button" onClick={() => go(u.url)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-muted/60">
                        <Clock className="size-4 shrink-0 text-muted-foreground" />
                        <span className="min-w-0 flex-1 truncate text-sm">{u.title}</span>
                        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{time(u.fireAt)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section>
              <div className="mb-1.5 flex items-center justify-between">
                <h3 className={cn(HEADING, "mb-0")}>New</h3>
                {unread.length > 0 && (
                  <button type="button" onClick={() => markRead("all")} className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline">
                    <CheckCheck className="size-3.5" /> Mark all read
                  </button>
                )}
              </div>
              {unread.length ? (
                <ul className="space-y-1">
                  <AnimatePresence initial={false}>{unread.map(row)}</AnimatePresence>
                </ul>
              ) : (
                <p className="rounded-xl border border-dashed border-border px-3 py-4 text-center text-sm text-muted-foreground">No new notifications.</p>
              )}
            </section>

            {earlier.length > 0 && (
              <section>
                <h3 className={HEADING}>Earlier</h3>
                <ul className="space-y-1">
                  <AnimatePresence initial={false}>{earlier.map(row)}</AnimatePresence>
                </ul>
              </section>
            )}
          </>
        )}
      </ModalBody>
      <ModalFooter
        start={
          items.length > 0 ? (
            <ModalButton
              variant="ghost"
              onClick={() =>
                open("confirm", {
                  title: "Clear all notifications?",
                  description: "They'll be removed from this list. Reminders that already came due won't be sent again.",
                  confirmLabel: "Clear all",
                  onConfirm: () => dismiss("all"),
                })
              }
            >
              <Trash2 /> Clear all
            </ModalButton>
          ) : undefined
        }
      >
        <ModalButton variant="secondary" onClick={() => open("settings", { section: "notifications" })}>
          <Settings2 /> Settings
        </ModalButton>
      </ModalFooter>
    </>
  );
}

const HEADING = "mb-1.5 text-2xs font-medium uppercase tracking-wide text-muted-foreground";
const CHIP = "inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-2xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";
