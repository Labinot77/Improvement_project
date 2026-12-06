"use client";

import Link from "next/link";
import { useState } from "react";
import { LogIn, LogOut, Monitor, Moon, Settings, Sun, User } from "lucide-react";
import { toast } from "@/lib/toast";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { createClient } from "@/lib/supabase/client";
import { getUser } from "@/lib/user/getUser_client";
import { useModal } from "@/providers/Modalprovider";
import { useThemeSwitch } from "@/providers/ThemeProvider";

const THEMES = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

/** Who's signed in, plus sign-out. Shared by the desktop avatar menu and the phone's More sheet. */
export function useAccount() {
  const { user, isLoggedIn } = getUser();
  const [signingOut, setSigningOut] = useState(false);
  const name: string = user?.user_metadata?.user_name ?? user?.email?.split("@")[0] ?? "Guest";
  const avatar: string | undefined = user?.user_metadata?.avatar_url;

  async function signOut() {
    setSigningOut(true);
    const { error } = await createClient().auth.signOut({ scope: "global" });
    if (error) {
      setSigningOut(false);
      toast.error("Couldn't sign out", { description: error.message });
      return;
    }
    window.location.reload();
  }
  return { user, isLoggedIn, name, avatar, email: user?.email as string | undefined, signOut, signingOut };
}

/** The signed-in user's avatar (initials, or a person icon when signed out) */
export function AccountAvatar({ className }: { className?: string }) {
  const { isLoggedIn, name, avatar } = useAccount();
  return (
    <Avatar className={className ?? "size-8 border border-border"}>
      {avatar && <AvatarImage src={avatar} alt="" />}
      <AvatarFallback className="bg-muted text-2xs">{isLoggedIn ? name.slice(0, 2).toUpperCase() : <User className="size-4 text-muted-foreground" />}</AvatarFallback>
    </Avatar>
  );
}

/** Avatar button in the desktop top bar: profile, settings, theme and sign in/out. */
export function AccountMenu() {
  const { user, isLoggedIn, name, signOut, signingOut } = useAccount();
  const { open } = useModal();
  const { theme, switchTo } = useThemeSwitch();

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Account menu"
          className="rounded-full outline-none ring-offset-2 ring-offset-background transition hover:ring-2 hover:ring-border focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <AccountAvatar />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56 rounded-xl border-border bg-popover p-1 shadow-pop">
        <DropdownMenuLabel className="px-2 py-1.5 font-normal">
          <p className="truncate text-sm font-medium text-foreground">{isLoggedIn ? name : "Not signed in"}</p>
          {user?.email && <p className="truncate text-xs text-muted-foreground">{user.email}</p>}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {isLoggedIn && (
          <DropdownMenuItem onSelect={() => open("profile", {})} className="gap-2.5 rounded-lg py-2">
            <User className="size-4 text-muted-foreground" /> Profile
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild className="gap-2.5 rounded-lg py-2">
          <Link href="/settings">
            <Settings className="size-4 text-muted-foreground" /> Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="gap-2.5 rounded-lg py-2">
            <Sun className="size-4 text-muted-foreground dark:hidden" />
            <Moon className="hidden size-4 text-muted-foreground dark:block" />
            Theme
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="rounded-xl border-border bg-popover p-1 shadow-pop">
            <DropdownMenuRadioGroup value={theme} onValueChange={(v) => switchTo(v as "light" | "dark" | "system")}>
              {THEMES.map(({ value, label, icon: Icon }) => (
                <DropdownMenuRadioItem key={value} value={value} className="gap-2.5 rounded-lg py-2">
                  <Icon className="size-4 text-muted-foreground" /> {label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        {isLoggedIn ? (
          <DropdownMenuItem
            onSelect={(e) => {
              e.preventDefault();
              signOut();
            }}
            disabled={signingOut}
            className="gap-2.5 rounded-lg py-2"
          >
            <LogOut className="size-4 text-muted-foreground" /> {signingOut ? "Signing out…" : "Sign out"}
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => open("login", {})} className="gap-2.5 rounded-lg py-2">
            <LogIn className="size-4 text-muted-foreground" /> Sign in
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
