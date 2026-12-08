import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import PageHeader from "@/app/components/PageHeader";
import { ThemeToggle } from "@/app/components/layout/ThemeToggle";
import { getUser } from "@/lib/user/getUser_server";
import { CARD, PAGE } from "@/constants/ui";
import { APP_NAME, NAV } from "@/constants/Sidebar";
import { TARGET_HOURS } from "@/constants/sleep/main";
import { WEEKLY_GOAL } from "@/constants/fitness";
import { ResetLocal } from "./components/ResetLocal";
import { MotionToggle } from "./components/MotionToggle";
import { NotificationSettings } from "./components/NotificationSettings";
import pkg from "@/package.json";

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

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3" aria-label={title}>
      <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
      <div className={`${CARD} divide-y divide-border overflow-hidden`}>{children}</div>
    </section>
  );
}

function Row({ title, hint, children }: { title: string; hint?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <div className="min-w-0">
        <p className="text-md font-medium">{title}</p>
        {hint && <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

const Value = ({ children }: { children: ReactNode }) => <span className="text-sm tabular-nums text-muted-foreground">{children}</span>;

// Settings: appearance, preferences, about the app, and where your data lives.
// Account actions live in the avatar menu (top right), so there's no account page here.
export default async function SettingsPage() {
  const user = await getUser();

  return (
    <div className={`${PAGE} max-w-3xl`}>
      <PageHeader title="Settings" subtitle="Appearance, preferences and information about the app." />

      <Group title="Appearance">
        <Row title="Theme" hint="Light, dark, or follow your device. Saved in this browser.">
          <ThemeToggle showLabels className="w-full sm:w-72" />
        </Row>
        <Row title="Motion" hint="Reduced keeps quick fades only, with no sliding, scaling or bouncing. Automatic follows your device's accessibility setting. Saved in this browser.">
          <MotionToggle className="w-full sm:w-72 sm:shrink-0" />
        </Row>
      </Group>

      <section className="scroll-mt-20 space-y-3" aria-label="Notifications">
        <h2 className="text-sm font-medium text-muted-foreground">Notifications</h2>
        <NotificationSettings />
      </section>

      <Group title="Preferences">
        <Row title="Sleep target" hint="Used for sleep quality and the target line on charts.">
          <Value>{TARGET_HOURS} hours</Value>
        </Row>
        <Row title="Weekly workout goal" hint="Sessions per week, used on Physical Activity and the overview.">
          <Value>{WEEKLY_GOAL} sessions</Value>
        </Row>
        <Row title="Daily intention" hint="Set it from the greeting on the Overview. Kept in this browser for the day.">
          <Link href="/main" className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline">
            Open overview <ChevronRight className="size-4" />
          </Link>
        </Row>
      </Group>

      <Group title="Application">
        <Row title={APP_NAME} hint="A personal dashboard for tasks, reflection, sleep, activity and food.">
          <Value>Version {pkg.version}</Value>
        </Row>
        <nav aria-label="Sections">
          {NAV.map(({ title, href, icon: Icon }) => (
            <Link key={href} href={href} className="flex items-center gap-3 border-t border-border px-5 py-3 transition-colors first:border-t-0 hover:bg-muted/60 sm:px-6">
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
          hint={user ? <>Tasks, journal, lessons, sleep, workouts and recipes are saved to your account ({user.email}) and available on any device.</> : "Sign in from the avatar menu to save your records to an account."}
        >
          <Value>{user ? "Synced" : "Not signed in"}</Value>
        </Row>
        <Row title="This browser" hint="Theme, motion choice and daily intentions are stored locally. Resetting doesn't touch your account data.">
          <ResetLocal />
        </Row>
      </Group>
    </div>
  );
}
