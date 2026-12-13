import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./launch.css";
import { ModalProvider } from "../providers/Modalprovider";
import { NotificationsProvider } from "./components/notifications/NotificationsProvider";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import AppSidebar from "./components/layout/Sidebar";
import AppTopbar from "./components/layout/Topbar";
import { CommandMenu } from "./components/layout/CommandMenu";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { Toaster } from "@/components/ui/sonner";
import { TabBar } from "./components/layout/TabBar";
import { NoContextMenu, NoZoom, OfflineBanner, ServiceWorker, TimeZoneCookie } from "./components/layout/AppShell";
import { NavProgress } from "./components/layout/NavProgress";
import { PullToRefresh } from "./components/layout/PullToRefresh";
import { MOTION_SCRIPT } from "@/lib/motionScript";
import { LAUNCH_SCRIPT } from "@/lib/launch";
import { LAUNCH_IMAGES } from "@/lib/launchImages";
import { LaunchScreen } from "./components/layout/LaunchScreen";
import { TodayProvider } from "@/lib/today";
import { TZ_COOKIE, todayIn, validTimeZone } from "@/lib/user/today";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Life Tracker",
  description: "Track everything. Improve everything.",
  applicationName: "Life Tracker",
  // Home Screen app on iOS: full screen, content runs under a translucent status bar
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Tracker",
    // What iOS shows while the installed app starts: the launch screen's first frame (scripts/generate-launch-images.py)
    startupImage: LAUNCH_IMAGES,
  },
  icons: {
    icon: [{ url: "/favicon.ico" }, { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Feels like an app: no pinch or double-tap zoom (iOS Safari ignores these; NoZoom and
  // the touch-action rule in globals.css cover it). Text stays at readable sizes instead.
  maximumScale: 1,
  userScalable: false,
  // Full screen including the notch / Dynamic Island / home indicator areas; components pad with env(safe-area-inset-*)
  viewportFit: "cover",
  // The on-screen keyboard overlays the page instead of resizing it (bottom drawers stay put)
  interactiveWidget: "overlays-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eaece7" },
    { media: "(prefers-color-scheme: dark)", color: "#111510" },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // shadcn persists the open/closed state in a cookie
  const cookieStore = await cookies();
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";
  // Today in the device's time zone (see lib/today.tsx)
  const today = todayIn(validTimeZone(cookieStore.get(TZ_COOKIE)?.value));

  return (
    <html
      lang="en"
      suppressHydrationWarning // next-themes sets the theme class before React loads
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        {/* Motion setting and launch screen, decided before the first paint */}
        <script dangerouslySetInnerHTML={{ __html: MOTION_SCRIPT + LAUNCH_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-background text-foreground">
        <TodayProvider today={today}>
        <ThemeProvider>
          <LaunchScreen />
          <TooltipProvider>
            <NotificationsProvider>
            <ModalProvider>
              <CommandMenu>
                <SidebarProvider defaultOpen={defaultOpen}>
                  <AppSidebar />
                  {/* min-w-0: wide content (tables) scrolls inside its own box instead of widening the page.
                      Phones: no top bar, so content starts below the status bar and ends above the bottom bar */}
                  <SidebarInset className="min-h-dvh min-w-0 bg-transparent max-md:pb-[calc(4.5rem+env(safe-area-inset-bottom))] max-md:pt-[env(safe-area-inset-top)]">
                    <AppTopbar />
                    <OfflineBanner />
                    <PullToRefresh />
                    {children}
                  </SidebarInset>
                  <TabBar />
                </SidebarProvider>
              </CommandMenu>
            </ModalProvider>
            </NotificationsProvider>
          </TooltipProvider>
          {/* Top-centre, clear of the top bar (desktop) and the status bar (phones, where only errors
              and actionable toasts appear; see lib/toast.ts) */}
          <Toaster position="top-center" offset={{ top: "4.5rem" }} mobileOffset={{ top: "calc(env(safe-area-inset-top) + 0.5rem)", left: "12px", right: "12px" }} />
          <ServiceWorker />
          <NoZoom />
          <NoContextMenu />
          <TimeZoneCookie />
          <NavProgress />
        </ThemeProvider>
        </TodayProvider>
      </body>
    </html>
  );
}