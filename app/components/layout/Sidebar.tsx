"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { FADE, SPRING } from "@/lib/motion";
import { Settings } from "lucide-react";
import { APP_NAME, NAV_GROUPS } from "@/constants/Sidebar";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { useModal } from "@/providers/Modalprovider";
import { BrandMark } from "@/app/components/BrandMark";
import { NavPending } from "./NavPending";

// Item styling shared by nav links and the settings link. The active background
// is a Motion element (below) that slides between items.
// Collapsed: every item is the same 32px square with no padding and the icon centred in it,
// so icons, hover backgrounds and the active highlight all share one centre line.
const ITEM =
  "relative isolate h-9 gap-3 rounded-lg px-2.5 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground data-[active=true]:bg-transparent data-[active=true]:font-medium data-[active=true]:text-foreground [&>svg]:size-[18px] data-[active=true]:[&>svg]:text-brand group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0 group-data-[collapsible=icon]:p-0!";

function NavLink({ title, href, icon: Icon, active }: { title: string; href: string; icon: typeof Settings; active: boolean }) {
  const { state, isMobile } = useSidebar();
  const collapsed = state === "collapsed" && !isMobile;
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={active} tooltip={title} className={ITEM}>
        <Link href={href} aria-current={active ? "page" : undefined}>
          {!active && <NavPending variant="sidebar" />}
          {active && (
            <motion.span
              layoutId="nav-active"
              aria-hidden
              className="absolute inset-0 -z-10 rounded-lg bg-gradient-nav shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--primary)_18%,transparent)] before:absolute before:inset-y-2 before:-left-3 before:w-[3px] before:rounded-r-full before:bg-gradient-brand group-data-[collapsible=icon]:before:hidden"
              transition={SPRING}
            />
          )}
          <Icon />
          {/* Collapsed: the label is removed from the layout (fading alone left it taking space,
              which pushed the icon off centre) */}
          <motion.span
            initial={false}
            animate={{ opacity: collapsed ? 0 : 1, x: collapsed ? -6 : 0 }}
            transition={FADE}
            className="group-data-[collapsible=icon]:hidden"
          >
            {title}
          </motion.span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

/** Opens Settings as a drawer, styled like the nav links above it */
function SettingsButton() {
  const { open } = useModal();
  const { state, isMobile } = useSidebar();
  const collapsed = state === "collapsed" && !isMobile;
  return (
    <SidebarMenuItem>
      <SidebarMenuButton tooltip="Settings" className={ITEM} onClick={() => open("settings", {})} aria-haspopup="dialog">
        <Settings />
        <motion.span initial={false} animate={{ opacity: collapsed ? 0 : 1, x: collapsed ? -6 : 0 }} transition={FADE} className="group-data-[collapsible=icon]:hidden">
          Settings
        </motion.span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export default function AppSidebar() {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Sidebar collapsible="icon" side="left" className="border-sidebar-border">
      {/* Logo */}
      <SidebarHeader className="px-3 pb-1 pt-4">
        <Link
          href="/main"
          className="flex items-center gap-2.5 rounded-lg px-1.5 py-1 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
        >
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-gradient-brand text-primary-foreground shadow-glow">
            <BrandMark className="size-[18px]" strokeWidth={2.3} />
          </span>
          <span className="truncate text-md font-semibold tracking-tight group-data-[collapsible=icon]:hidden">{APP_NAME}</span>
        </Link>
      </SidebarHeader>

      {/* Sections, grouped */}
      <SidebarContent className="gap-0 px-1.5 py-1">
        {NAV_GROUPS.map((group) => (
          <SidebarGroup key={group.label} className="py-1.5">
            <SidebarGroupLabel className="h-7 px-2.5 text-2xs font-medium uppercase tracking-[0.08em] text-muted-foreground/70">
              {group.label}
            </SidebarGroupLabel>
            <SidebarMenu className="gap-0.5">
              {group.items.map((item) => (
                <NavLink key={item.href} {...item} active={isActive(item.href)} />
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>

      {/* Settings (a drawer; the theme lives inside it) */}
      <SidebarFooter className="px-3 pb-4 group-data-[collapsible=icon]:px-3.5">
        <SidebarMenu className="gap-0.5">
          <SettingsButton />
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
