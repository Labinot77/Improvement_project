"use client";

import Link from "next/link";
import { ChevronRight, User } from "lucide-react";
import PageHeader from "@/app/components/PageHeader";
import { ThemeToggle } from "@/app/components/layout/ThemeToggle";
import { useModal } from "@/providers/Modalprovider";
import { getUser } from "@/lib/user/getUser_client";
import { CARD, PAGE } from "@/constants/ui";
import { NAV } from "@/constants/Sidebar";

function Row({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <div>
        <p className="text-[15px] font-medium">{title}</p>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

// Settings: appearance and account
export default function SettingsPage() {
  const { open } = useModal();
  const { user, isLoggedIn } = getUser();

  return (
    <div className={`${PAGE} max-w-3xl`}>
      <PageHeader title="Settings" subtitle="Appearance and account." />

      <section className="space-y-3">
        <h2 className="text-sm text-muted-foreground">Appearance</h2>
        <div className={`${CARD} divide-y divide-border`}>
          <Row title="Theme" hint="Light, dark, or follow your device.">
            <ThemeToggle showLabels className="w-full sm:w-72" />
          </Row>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm text-muted-foreground">Account</h2>
        <div className={`${CARD} divide-y divide-border`}>
          <Row title={isLoggedIn ? (user?.user_metadata?.user_name ?? "Your account") : "Not signed in"} hint={user?.email ?? "Sign in to sync your data."}>
            <button
              type="button"
              onClick={() => open(isLoggedIn ? "profile" : "login", {})}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3.5 text-sm font-medium transition hover:bg-muted active:scale-[0.98]"
            >
              <User className="size-4 text-muted-foreground" />
              {isLoggedIn ? "Manage account" : "Sign in"}
            </button>
          </Row>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm text-muted-foreground">Sections</h2>
        <nav className={`${CARD} divide-y divide-border overflow-hidden`}>
          {NAV.map(({ title, href, icon: Icon }) => (
            <Link key={href} href={href} className="flex items-center gap-3 px-5 py-3 text-[15px] transition-colors hover:bg-muted/60 sm:px-6">
              <Icon className="size-4 text-muted-foreground" />
              <span className="flex-1">{title}</span>
              <ChevronRight className="size-4 text-muted-foreground" />
            </Link>
          ))}
        </nav>
      </section>
    </div>
  );
}
