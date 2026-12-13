"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ThemeToggle } from "@/app/components/layout/ThemeToggle";
import { useAccount } from "@/app/components/layout/AccountMenu";
import { cn } from "@/lib/utils";
import { CARD } from "@/constants/ui";
import { APP_NAME, NAV } from "@/constants/Sidebar";
import { TARGET_HOURS } from "@/constants/sleep/main";
import { WEEKLY_GOAL } from "@/constants/fitness";
import { ResetLocal } from "./ResetLocal";
import { MotionToggle } from "./MotionToggle";
import { NotificationSettings } from "./NotificationSettings";
import pkg from "@/package.json";

/*
 * Everything in Settings: appearance, notifications, preferences, the app, and where your data lives.
 * Shown in the Settings drawer (opened from the sidebar, the More sheet, the avatar menu, the command
 * palette and the notification centre). The /settings page shows the same thing, for old links.
 * Account actions live in the avatar menu, so there's no account section here.
 */

export type SettingsSection = "notifications";

// What each section is for (shown under Application)
const FEATURES: Record<string, string> = {
  "/main": "Your day at a glance: tasks, sleep, activity and more",
  "/calendar": "Everything by date: tasks, trades, workouts, sleep, journal, lessons and events",
  "/progress": "Every task in one list: one-offs, recurring tasks and non-negotiables, with reminders",
  "/journal": "Daily entries with mood and prompts",
  "/lessons": "What life teaches you, by category",
  "/sleep": "Nightly sleep log with weekly and monthly trends",
  "/activity": "Workouts, program, records and weekly progress",
  "/recipes": "Recipe collection and weekly meal plan",
  "/trading": "Day trades with automatic stats, weekly returns and reviews",
};

function Group({ title, id, children, plain }: { title: string; id?: string; children: ReactNode; plain?: boolean }) {
  return (
    <section id={id} className="scroll-mt-4 space-y-2.5" aria-label={title}>
      <h2 className="px-1 text-sm font-medium text-muted-foreground">{title}</h2>
      {plain ? children : <div className={`${CARD} divide-y divide-border overflow-hidden`}>{children}</div>}
    </section>
  );
}

/** One setting. In the drawer the control always sits under its label (there's no room beside it). */
function Row({ title, hint, children, stacked }: { title: string; hint?: ReactNode; children?: ReactNode; stacked?: boolean }) {
  return (
    <div className={cn("flex flex-col gap-3 px-5 py-4", !stacked && "sm:flex-row sm:items-center sm:justify-between sm:px-6")}>
      <div className="min-w-0">
        <p className="text-md font-medium">{title}</p>
        {hint && <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

const Value = ({ children }: { children: ReactNode }) => <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{children}</span>;

export function SettingsContent({ inDrawer, section, onNavigate }: { inDrawer?: boolean; section?: SettingsSection; onNavigate?: () => void }) {
  const { user, isLoggedIn } = useAccount();
  const root = useRef<HTMLDivElement>(null);
  const control = inDrawer ? "w-full" : "w-full sm:w-72 sm:shrink-0";

  // Opened for one section (e.g. from the notification centre): bring it into view
  useEffect(() => {
    if (!section) return;
    const t = setTimeout(() => root.current?.querySelector(`#${section}`)?.scrollIntoView({ block: "start", behavior: "smooth" }), 250);
    return () => clearTimeout(t);
  }, [section]);

  return (
    <div ref={root} className="space-y-7">
      <Group title="Appearance">
        <Row stacked={inDrawer} title="Theme" hint="Light, dark, or follow your device. Saved in this browser.">
          <ThemeToggle showLabels className={control} />
        </Row>
        <Row stacked={inDrawer} title="Motion" hint="Reduced keeps quick fades only, with no sliding, scaling or bouncing. Automatic follows your device's accessibility setting. Saved in this browser.">
          <MotionToggle className={control} />
        </Row>
      </Group>

      <Group title="Notifications" id="notifications" plain>
        <NotificationSettings />
      </Group>

      <Group title="Preferences">
        <Row title="Sleep target" hint="Used for sleep quality and the target line on charts.">
          <Value>{TARGET_HOURS} hours</Value>
        </Row>
        <Row title="Weekly workout goal" hint="Sessions per week, used on Physical Activity and the overview.">
          <Value>{WEEKLY_GOAL} sessions</Value>
        </Row>
        <Row title="Daily intention" hint="Set it from the greeting on the Overview. Kept in this browser for the day.">
          <Link href="/main" data-touch onClick={onNavigate} className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-brand hover:underline">
            Open overview <ChevronRight className="size-4" />
          </Link>
        </Row>
      </Group>

      <Group title="Application">
        <Row title={APP_NAME} hint="A personal dashboard for tasks, reflection, sleep, activity, food and trading.">
          <Value>Version {pkg.version}</Value>
        </Row>
        <nav aria-label="Sections">
          {NAV.map(({ title, href, icon: Icon }) => (
            <Link key={href} href={href} onClick={onNavigate} className="flex items-center gap-3 border-t border-border px-5 py-3 transition-colors first:border-t-0 hover:bg-muted/60 sm:px-6">
              <Icon className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{title}</span>
                <span className="block truncate text-xs text-muted-foreground">{FEATURES[href]}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          ))}
        </nav>
      </Group>

      <Group title="Data and storage">
        <Row
          title="Your records"
          hint={isLoggedIn && user?.email ? <>Tasks, journal, lessons, sleep, workouts, recipes and trades are saved to your account ({user.email}) and available on any device.</> : "Sign in from the avatar menu to save your records to an account."}
        >
          <Value>{isLoggedIn ? "Synced" : "Not signed in"}</Value>
        </Row>
        <Row stacked={inDrawer} title="This browser" hint="Theme, motion choice and daily intentions are stored locally. Resetting doesn't touch your account data.">
          <ResetLocal />
        </Row>
      </Group>
    </div>
  );
}
