"use client";

import { useState } from "react";
import { GitBranch, Goal, TrendingUp } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ModalBody, ModalButton, ModalFooter, ModalHeader } from "@/app/components/Modal";

const supabase = createClient();

const STATS = [
  { label: "Modules", value: "7" },
  { label: "Charts", value: "12+" },
  { label: "Insights", value: "∞" },
];

const PROVIDER_BUTTON = "h-12 w-full rounded-xl border-border bg-foreground/[0.03] text-foreground";

// Content only: the provider wraps it in <Modal>
export function LoginModal() {
  const [loading, setLoading] = useState<"github" | "google" | null>(null);

  async function signIn(provider: "github" | "google") {
    setLoading(provider);
    await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  }

  return (
    <>
      <ModalHeader
        icon={<TrendingUp />}
        color="var(--primary)"
        eyebrow="Life Tracker"
        title="Sign in to your dashboard"
        subtitle="Track every dimension of your life: sleep, fitness and progress."
      />

      <ModalBody>
        <div className="grid grid-cols-3 gap-2">
          {STATS.map((s) => (
            <div key={s.label} className="rounded-xl border border-border bg-foreground/[0.03] px-3 py-2.5 text-center">
              <p className="text-base font-semibold text-foreground">{s.value}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <ModalButton variant="secondary" onClick={() => signIn("github")} disabled={!!loading} className={PROVIDER_BUTTON}>
            {loading === "github" ? "Redirecting…" : <><GitBranch /> Continue with GitHub</>}
          </ModalButton>
          <ModalButton variant="secondary" onClick={() => signIn("google")} disabled={!!loading} className={PROVIDER_BUTTON}>
            {loading === "google" ? "Redirecting…" : <><Goal /> Continue with Google</>}
          </ModalButton>
        </div>
      </ModalBody>

      <ModalFooter start={<p className="w-full text-center text-xs text-muted-foreground">Your data is private and only visible to you.</p>} />
    </>
  );
}
