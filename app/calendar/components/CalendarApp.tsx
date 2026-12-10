"use client";

import { useCallback, useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { addMonths } from "date-fns";
import {
  BookOpen,
  Cake,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Keyboard,
  ListChecks,
  ListFilter,
  NotebookPen,
  Plus,
  Rows3,
  Rows4,
  Search,
} from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DatePicker } from "@/components/ui/date-picker";
import { KINDS, VIEWS, type CalendarView } from "@/constants/calendar";
import { iso, longDate, rangeFor, shift, toDate, weekOf } from "@/app/calendar/data/main";
import { SWAP } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { CalendarData, CalendarKind } from "@/types/calendar";
import { CalendarProvider } from "./useCalendarStore";
import { useCreate } from "./useCreate";
import { MonthView } from "./MonthView";
import { TimelineView } from "./TimelineView";
import { useNow } from "@/lib/useNow";
import { formatDate } from "@/lib/mics/date";
import { AgendaView } from "./AgendaView";
import { DayDrawer } from "./DayDrawer";
import { Legend, SidePanel } from "./SidePanel";
import { SearchDialog } from "./SearchDialog";
import { DayPeek } from "./DayPeek";
import { OccasionsDrawer, OccasionsTile } from "./Occasions";
import { useModal } from "@/providers/Modalprovider";

const BTN =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-medium transition-colors hover:bg-muted active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40";
const ICON = "inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40";

const SHORTCUTS: [string, string][] = [
  ["T", "Go to today"],
  ["← / →", "Previous / next period"],
  ["M W D A", "Month, week, day, agenda"],
  ["N", "New task on the selected day"],
  ["/", "Search"],
  ["?", "Show shortcuts"],
];

/* ---------------- per-browser preferences (filters, density) ---------------- */
const prefListeners = new Set<() => void>();
function usePref(key: string, fallback: string) {
  const value = useSyncExternalStore(
    (l) => {
      prefListeners.add(l);
      return () => prefListeners.delete(l);
    },
    () => {
      try {
        return localStorage.getItem(key) ?? fallback;
      } catch {
        return fallback;
      }
    },
    () => fallback,
  );
  const set = useCallback(
    (v: string) => {
      try {
        localStorage.setItem(key, v);
      } catch {
        // storage blocked: the choice just won't be remembered
      }
      prefListeners.forEach((l) => l());
    },
    [key],
  );
  return [value, set] as const;
}

function periodTitle(view: CalendarView, date: string) {
  const d = toDate(date);
  if (view === "day") return longDate(date) + " " + d.getFullYear();
  if (view === "week") {
    const w = weekOf(date);
    const a = toDate(w[0]);
    const b = toDate(w[6]);
    const sameMonth = a.getMonth() === b.getMonth();
    return `${a.getDate()}${sameMonth ? "" : ` ${a.toLocaleDateString("en-GB", { month: "short" })}`} – ${b.getDate()} ${b.toLocaleDateString("en-GB", { month: "short", year: "numeric" })}`;
  }
  return d.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
}

const step = (view: CalendarView, date: string, dir: 1 | -1) =>
  view === "day" ? shift(date, dir) : view === "week" ? shift(date, 7 * dir) : iso(addMonths(toDate(date), dir));

/** The Calendar section: one view over every section's records. */
type AppProps = {
  data: CalendarData;
  initialView: CalendarView;
  initialDate: string;
  today: string;
  openOnLoad?: boolean;
  /** Drawn before the data has arrived (the page streams it): real toolbar and dates, no items yet */
  pending?: boolean;
};

export function CalendarApp(props: AppProps) {
  return (
    <CalendarProvider data={props.data}>
      <CalendarInner {...props} />
    </CalendarProvider>
  );
}

function CalendarInner({ data, initialView, initialDate, today: serverToday, openOnLoad, pending }: AppProps) {
  // "Today" and the time come from this device's clock (the server may be in another time zone),
  // and roll over at midnight without a refresh
  const now = useNow();
  const today = now ? formatDate(now) : serverToday;
  const router = useRouter();
  const create = useCreate();
  const [view, setView] = useState<CalendarView>(initialView);
  const [date, setDate] = useState(initialDate);
  // ?date=…&open=1 (e.g. from a notification): open that day's drawer
  const [openDay, setOpenDay] = useState<string | null>(openOnLoad ? initialDate : null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [occasionsOpen, setOccasionsOpen] = useState(false);
  const modal = useModal();
  const [loading, startTransition] = useTransition();

  const [hiddenPref, setHiddenPref] = usePref("calendar:hidden", "");
  const [density, setDensity] = usePref("calendar:density", "comfortable");
  const hidden = new Set(hiddenPref.split(",").filter(Boolean) as CalendarKind[]);
  const visible = new Set(KINDS.filter((k) => !hidden.has(k)));
  const toggleKind = (k: CalendarKind) => {
    const next = new Set(hidden);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    setHiddenPref([...next].join(","));
  };
  const onlyKind = (k: CalendarKind | null) => setHiddenPref(k ? KINDS.filter((x) => x !== k).join(",") : "");
  const matches = useCallback((): boolean => true, []);

  // Same month: switch instantly (no server trip). Another month: fetch it, keeping the current view until it's ready.
  const go = useCallback(
    (nextDate: string, nextView: CalendarView = view) => {
      const r = rangeFor(nextDate);
      const url = `/calendar?view=${nextView}&date=${nextDate}`;
      if (r.from >= data.from && r.to <= data.to) {
        setDate(nextDate);
        setView(nextView);
        window.history.replaceState(null, "", url);
      } else {
        startTransition(() => {
          setDate(nextDate);
          setView(nextView);
          router.push(url, { scroll: false });
        });
      }
    },
    [data.from, data.to, router, view],
  );

  const openDayAt = (d: string) => {
    if (d < data.from || d > data.to) go(d);
    // Tapping a day in this month also selects it (the phone list under the grid follows)
    else if (view === "month" && d.slice(0, 7) === date.slice(0, 7)) setDate(d);
    setOpenDay(d);
  };
  const goToDay = (d: string) => go(d, "day");

  // Keyboard shortcuts (not while typing or while a drawer / dialog is open)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || t.closest("input, textarea, select, [contenteditable=true]") || document.querySelector("[role=dialog], [role=alertdialog]")) return;
      const k = e.key.toLowerCase();
      const v = VIEWS.find((x) => x.key === k);
      if (v) go(date, v.id);
      else if (k === "t") go(today);
      else if (k === "arrowleft" || k === "j") go(step(view, date, -1));
      else if (k === "arrowright" || k === "k") go(step(view, date, 1));
      else if (k === "n") create.task(date);
      else if (k === "/") setSearchOpen(true);
      else if (e.key === "?") setHelpOpen(true);
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [create, date, go, today, view]);

  const compact = density === "compact";
  const days = view === "day" ? [date] : weekOf(date);

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_18.5rem]">
      <div className="min-w-0 space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="flex min-w-0 items-center gap-2 max-md:basis-full md:shrink-0">
            <h1 className="min-w-0 truncate text-2xl font-semibold tracking-tight max-md:flex-1" aria-live="polite">
              {periodTitle(view, date)}
            </h1>
            <div className="flex items-center gap-0.5">
              <button type="button" onClick={() => go(step(view, date, -1))} className={ICON} aria-label="Previous" data-touch>
                <ChevronLeft className="size-5" />
              </button>
              <button type="button" onClick={() => go(step(view, date, 1))} className={ICON} aria-label="Next" data-touch>
                <ChevronRight className="size-5" />
              </button>
            </div>
            <button type="button" onClick={() => go(today)} disabled={date === today} className={cn(BTN, "h-8 px-2.5 text-xs disabled:opacity-50")}>
              Today
            </button>
          </div>

          <div className="flex items-center gap-2 max-md:w-full md:ml-auto">
            <Tabs value={view} onValueChange={(v) => go(date, v as CalendarView)}>
              <TabsList aria-label="Calendar view">
                {VIEWS.map((v) => (
                  <TabsTrigger key={v.id} value={v.id} className={cn("px-3", v.id === "week" && "max-md:hidden")}>
                    {v.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            <div className="ml-auto flex items-center gap-0.5 md:gap-1">
              {/* Jump to a date */}
              <div className="w-9 overflow-hidden [&_button]:h-9 [&_button]:w-9 [&_button]:justify-center [&_button]:px-0 [&_span]:sr-only" title="Go to date">
                <DatePicker value={date} onChange={(d) => go(d)} aria-label="Go to date" />
              </div>
              <button type="button" onClick={() => setSearchOpen(true)} className={ICON} aria-label="Search the calendar" title="Search (/)">
                <Search className="size-4" />
              </button>

              {/* Filters (phones / tablets: the legend lives here; desktop also has it in the side panel) */}
              <Popover>
                <PopoverTrigger asChild>
                  <button type="button" className={cn(ICON, "relative xl:hidden")} aria-label="Filter categories">
                    <ListFilter className="size-4" />
                    {hidden.size > 0 && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-primary" />}
                  </button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-64 rounded-xl p-4">
                  <Legend visible={visible} onToggle={toggleKind} onOnly={onlyKind} collapsible={false} />
                </PopoverContent>
              </Popover>

              {view === "month" && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button type="button" onClick={() => setDensity(compact ? "comfortable" : "compact")} className={cn(ICON, "max-md:hidden")} aria-label={compact ? "Comfortable layout" : "Compact layout"}>
                      {compact ? <Rows3 className="size-4" /> : <Rows4 className="size-4" />}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>{compact ? "Comfortable" : "Compact"}</TooltipContent>
                </Tooltip>
              )}

              <Popover open={helpOpen} onOpenChange={setHelpOpen}>
                <PopoverTrigger asChild>
                  <button type="button" className={cn(ICON, "max-lg:hidden")} aria-label="Keyboard shortcuts">
                    <Keyboard className="size-4" />
                  </button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-72 rounded-xl p-4">
                  <p className="mb-2 text-sm font-semibold">Keyboard shortcuts</p>
                  <dl className="space-y-1.5 text-sm">
                    {SHORTCUTS.map(([k, label]) => (
                      <div key={k} className="flex items-center justify-between gap-3">
                        <dt className="text-muted-foreground">{label}</dt>
                        <dd>
                          <kbd className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-sans text-xs">{k}</kbd>
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-3 text-xs text-muted-foreground">Right-click a day for more actions. Double-click the timeline to add a task at that time.</p>
                </PopoverContent>
              </Popover>

              {/* Quick create on the selected date */}
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="New"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-brand px-3.5 text-sm font-medium text-primary-foreground shadow-glow transition hover:bg-gradient-brand-hover active:scale-[0.98] max-md:w-9 max-md:justify-center max-md:px-0"
                  >
                    <Plus className="size-4" /> <span className="max-md:hidden">New</span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-52 rounded-xl border-border bg-popover p-1 shadow-pop">
                  <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">On {toDate(date).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => create.task(date)} className="gap-2.5 rounded-lg py-2">
                    <ListChecks className="size-4 text-muted-foreground" /> Task
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => create.workout(date)} className="gap-2.5 rounded-lg py-2">
                    <Dumbbell className="size-4 text-muted-foreground" /> Workout
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => create.journal(date)} className="gap-2.5 rounded-lg py-2">
                    <NotebookPen className="size-4 text-muted-foreground" /> Journal entry
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => create.lesson(date)} className="gap-2.5 rounded-lg py-2">
                    <BookOpen className="size-4 text-muted-foreground" /> Lesson
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => modal.open("occasion_form", { date })} className="gap-2.5 rounded-lg py-2">
                    <Cake className="size-4 text-muted-foreground" /> Birthday or occasion
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>

        {data.error && <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">Couldn&apos;t load the calendar: {data.error}</p>}

        {/* Loading (another month, or this one streaming in): a thin bar; the view stays put until the data is in */}
        <div className="relative h-0.5 overflow-hidden rounded-full" aria-hidden>
          {pending && <span className="sr-only">Loading the calendar…</span>}
          <AnimatePresence>
            {(loading || pending) && (
              <motion.span
                className="absolute inset-y-0 w-1/3 rounded-full bg-gradient-progress"
                initial={{ x: "-100%", opacity: 0 }}
                animate={{ x: "300%", opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
              />
            )}
          </AnimatePresence>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={`${view}:${view === "day" ? date : view === "week" ? weekOf(date)[0] : date.slice(0, 7)}`} {...SWAP}>
            {view === "month" && (
              <>
                <MonthView date={date} today={today} visible={visible} compact={compact} matches={matches} onOpenDay={openDayAt} onGoToDay={goToDay} />
                {/* Phones: the selected day's entries under the grid, like the iOS Calendar app */}
                <DayPeek date={date} today={today} visible={visible} onOpenDay={openDayAt} />
              </>
            )}
            {(view === "week" || view === "day") && <TimelineView days={days} today={today} now={now} visible={visible} matches={matches} onOpenDay={openDayAt} onGoToDay={goToDay} />}
            {view === "agenda" && <AgendaView date={date} today={today} visible={visible} matches={matches} onOpenDay={openDayAt} />}
          </motion.div>
        </AnimatePresence>

        {/* Phones / tablets: the side panel isn't shown, so birthdays & occasions get their own tile here */}
        <div className={cn("xl:hidden", pending && "pointer-events-none opacity-50")} aria-busy={pending || undefined}>
          <OccasionsTile occasions={data.occasions} today={today} onManage={() => setOccasionsOpen(true)} />
        </div>
      </div>

      {/* Desktop side panel: stays in view and scrolls on its own (the page scroll belongs to the calendar) */}
      <div aria-busy={pending || undefined} className={cn(pending && "pointer-events-none opacity-50", "scrollbar-thin transition-opacity max-xl:hidden xl:sticky xl:top-20 xl:-mr-2 xl:max-h-[calc(100dvh-6.5rem)] xl:overflow-y-auto xl:overscroll-contain xl:pb-1 xl:pr-2")}>
        <SidePanel date={date} today={today} visible={visible} onToggle={toggleKind} onOnly={onlyKind} onPick={(d) => go(d)} onOpenDay={openDayAt} onManageOccasions={() => setOccasionsOpen(true)} />
      </div>

      <DayDrawer date={openDay} today={today} onDate={(d) => openDayAt(d)} onClose={() => setOpenDay(null)} onGoToDay={goToDay} />
      <OccasionsDrawer open={occasionsOpen} onOpenChange={setOccasionsOpen} occasions={data.occasions} today={today} />
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} onPick={openDayAt} />
    </div>
  );
}
