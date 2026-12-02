"use client";

import { useState } from "react";
import { LogOut, User, BarChart2, Eye, EyeOff, Key } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getUser } from "@/lib/user/getUser_client";
import { Input } from "@/components/ui/input";
import { ModalBody, ModalButton, ModalFooter, ModalHeader, modalField } from "@/app/components/Modal";

// TODO: Users are able to add their API key for GEMINI, to as of current get up-to-date prices on food from recipies tile.

const supabase = createClient();

const SECTION = "rounded-xl border border-border bg-foreground/[0.03] p-4";
const SECTION_TITLE = "mb-3 flex items-center gap-2 text-xs font-medium text-muted-foreground";

// Content only: the provider wraps it in <Modal>
export function ProfileModal() {
  const { user } = getUser();
  const [signingOut, setSigningOut] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);
  const [savingKey, setSavingKey] = useState(false);

  const username = user?.user_metadata?.user_name as string | undefined;
  const email = user?.email;
  const avatarUrl = user?.user_metadata?.avatar_url as string | undefined;

  async function handleSignOut() {
    setSigningOut(true);
    await supabase.auth.signOut({ scope: "global" });
    window.location.reload();
  }

  async function handleSaveApiKey() {
    setSavingKey(true);
    try {
      // await supabase.from("profiles").update({ api_key: apiKey }).eq("id", user?.id);
    } finally {
      setSavingKey(false);
    }
  }

  return (
    <>
      <ModalHeader
        icon={
          avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt="" className="size-10 rounded-xl object-cover" />
          ) : (
            <User />
          )
        }
        color="var(--muted-foreground)"
        title={username ?? "Profile"}
        subtitle={email}
      />

      <ModalBody>
        <div className={SECTION}>
          <p className={SECTION_TITLE}>
            <BarChart2 className="size-3.5" /> Account
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-xs text-muted-foreground/75">Provider</p>
              <p className="mt-0.5 text-sm font-medium capitalize text-foreground">{user?.app_metadata?.provider ?? "—"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground/75">Member since</p>
              <p className="mt-0.5 text-sm font-medium text-foreground">
                {user?.created_at
                  ? new Date(user.created_at).toLocaleDateString("en-US", { month: "short", year: "numeric" })
                  : "—"}
              </p>
            </div>
          </div>
        </div>

        <div className={SECTION}>
          <p className={SECTION_TITLE}>
            <Key className="size-3.5" /> API Key
          </p>
          <div className="relative">
            <Input
              type={showApiKey ? "text" : "password"}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="sk-..."
              autoComplete="off"
              spellCheck={false}
              className={`${modalField} pr-10`}
            />
            <button
              type="button"
              onClick={() => setShowApiKey((v) => !v)}
              aria-label={showApiKey ? "Hide key" : "Show key"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground/80"
              tabIndex={-1}
            >
              {showApiKey ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          <ModalButton
            variant="secondary"
            onClick={handleSaveApiKey}
            disabled={savingKey || !apiKey.trim()}
            className="mt-3 w-full rounded-xl"
          >
            {savingKey ? "Saving…" : "Save API key"}
          </ModalButton>
        </div>
      </ModalBody>

      <ModalFooter>
        <ModalButton
          onClick={handleSignOut}
          disabled={signingOut}
          className="border border-destructive/30 bg-destructive/15 text-destructive hover:bg-destructive/25 hover:opacity-100"
        >
          <LogOut />
          {signingOut ? "Signing out…" : "Sign out"}
        </ModalButton>
      </ModalFooter>
    </>
  );
}
