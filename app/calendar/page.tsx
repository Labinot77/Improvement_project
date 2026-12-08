import { PAGE } from "@/constants/ui";
import { VIEWS, type CalendarView } from "@/constants/calendar";
import { getCalendarData } from "@/app/calendar/store/main";
import { rangeFor } from "@/app/calendar/data/main";
import { today as todayISO } from "@/lib/mics/date";
import { CalendarApp } from "./components/CalendarApp";

export const metadata = { title: "Calendar · Life Tracker" };

// Calendar: one timeline over To-do, Physical Activity, Sleep, Journal, Lessons and events
export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ view?: string; date?: string; open?: string }> }) {
  const sp = await searchParams;
  const today = todayISO();
  const view: CalendarView = VIEWS.some((v) => v.id === sp.view) ? (sp.view as CalendarView) : "month";
  const date = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) && !Number.isNaN(Date.parse(sp.date)) ? sp.date : today;
  const { from, to } = rangeFor(date);
  const data = await getCalendarData(from, to);

  return (
    <div className={PAGE}>
      <CalendarApp data={data} initialView={view} initialDate={date} today={today} openOnLoad={sp.open === "1" && date === sp.date} />
    </div>
  );
}
