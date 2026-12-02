"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn, Settings } from "lucide-react";
import { APP_NAME, NAV } from "@/constants/Sidebar";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { getUser } from "@/lib/user/getUser_client";
import { useModal } from "@/providers/Modalprovider";
import { ThemeFlip, ThemeToggle } from "./ThemeToggle";

// Item styling shared by nav links and footer links
const ITEM =
  "h-9 gap-3 rounded-lg px-2.5 text-[14px] text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground relative data-[active=true]:bg-primary/12 data-[active=true]:font-medium data-[active=true]:text-foreground [&>svg]:size-[18px] data-[active=true]:[&>svg]:text-brand dark:data-[active=true]:bg-[linear-gradient(90deg,rgba(167,139,250,0.18),rgba(96,165,250,0.05))] data-[active=true]:before:absolute data-[active=true]:before:inset-y-2 data-[active=true]:before:-left-3 data-[active=true]:before:w-[3px] data-[active=true]:before:rounded-r-full data-[active=true]:before:bg-gradient-brand group-data-[collapsible=icon]:before:hidden group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:justify-center";

export default function AppSidebar() {
  const pathname = usePathname();
  const { user, isLoggedIn } = getUser();
  const { open } = useModal();

  const name: string = user?.user_metadata?.user_name ?? user?.email ?? "Account";
  const avatar: string | undefined = user?.user_metadata?.avatar_url;

  return (
    <Sidebar collapsible="icon" side="left" className="border-sidebar-border">
      {/* Logo */}
      <SidebarHeader className="px-3 pb-2 pt-4">
        <Link
          href="/main"
          className="flex items-center gap-2.5 rounded-lg px-1.5 py-1 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
        >
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-gradient-brand text-primary-foreground shadow-sm">
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden>
              <path d="M5 13.5 9.5 18 19 7" />
            </svg>
          </span>
          <span className="truncate text-[15px] font-semibold tracking-tight group-data-[collapsible=icon]:hidden">{APP_NAME}</span>
        </Link>
      </SidebarHeader>

      {/* Sections */}
      <SidebarContent className="px-3 py-2 group-data-[collapsible=icon]:px-1.5">
        <SidebarMenu className="gap-0.5">
          {NAV.map(({ title, href, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <SidebarMenuItem key={href}>
                <SidebarMenuButton asChild isActive={active} tooltip={title} className={ITEM}>
                  <Link href={href} aria-current={active ? "page" : undefined}>
                    <Icon />
                    <span>{title}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarContent>

      {/* Settings, theme, account */}
      <SidebarFooter className="gap-3 px-3 pb-4 group-data-[collapsible=icon]:px-1.5">
        <SidebarMenu className="gap-0.5">
          <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={pathname.startsWith("/settings")} tooltip="Settings" className={ITEM}>
              <Link href="/settings">
                <Settings />
                <span>Settings</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>

        <ThemeToggle className="group-data-[collapsible=icon]:hidden" />
        <ThemeFlip className="mx-auto hidden group-data-[collapsible=icon]:grid" />

        <div className="border-t border-sidebar-border pt-3">
          {isLoggedIn ? (
            <button
              type="button"
              onClick={() => open("profile", {})}
              className="flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors hover:bg-sidebar-accent group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0"
              title="Account"
            >
              {avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatar} alt="" className="size-7 shrink-0 rounded-full object-cover" />
              ) : (
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-medium">
                  {name.slice(0, 2).toUpperCase()}
                </span>
              )}
              <span className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                <span className="block truncate text-sm font-medium leading-tight">{name}</span>
                <span className="block truncate text-xs text-muted-foreground">View account</span>
              </span>
            </button>
          ) : (
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton onClick={() => open("login", {})} tooltip="Sign in" className={ITEM}>
                  <LogIn />
                  <span>Sign in</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          )}
        </div>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
