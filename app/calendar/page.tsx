import { Suspense } from "react";
import { PAGE } from "@/constants/ui";
import { VIEWS, type CalendarView } from "@/constants/calendar";
import { getCalendarData } from "@/app/calendar/store/main";
import { emptyCalendar, rangeFor } from "@/app/calendar/data/main";
import { today as todayISO } from "@/lib/mics/date";
import { CalendarApp } from "./components/CalendarApp";
import { Fresh } from "@/app/components/loading/Fresh";

export const metadata = { title: "Calendar · Life Tracker" };

type Shown = { initialView: CalendarView; initialDate: string; today: string; openOnLoad: boolean };

async function Loaded({ from, to, ...shown }: Shown & { from: string; to: string }) {
  return <CalendarApp data={await getCalendarData(from, to)} {...shown} />;
}

// Calendar: one timeline over To-do, Physical Activity, Sleep, Journal, Lessons and events.
// The calendar itself (toolbar, dates, side panel) shows at once; its items stream in.
export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ view?: string; date?: string; open?: string }> }) {
  const sp = await searchParams;
  const today = todayISO();
  const view: CalendarView = VIEWS.some((v) => v.id === sp.view) ? (sp.view as CalendarView) : "month";
  const date = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) && !Number.isNaN(Date.parse(sp.date)) ? sp.date : today;
  const { from, to } = rangeFor(date);
  const shown: Shown = { initialView: view, initialDate: date, today, openOnLoad: sp.open === "1" && date === sp.date };

  return (
    <div className={PAGE}>
      {/* The placeholder never opens a day: that happens once, when the real calendar arrives */}
      <Suspense fallback={<CalendarApp data={emptyCalendar(from, to)} pending {...shown} openOnLoad={false} />}>
        <Loaded from={from} to={to} {...shown} />
      </Suspense>
      <Fresh />
    </div>
  );
}
